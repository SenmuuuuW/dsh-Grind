/**
 * GPT-SoVITS 内置安装：学习者看过要求、点了「下载并安装」才开始。拉代码、建独立环境、装依赖、下模型、写回配置。
 * 哪一步没成，日志和报错都留着，可以交给 DSH 会话接着弄。
 */
import { spawn } from 'node:child_process';
import { access, mkdir, rm, writeFile } from 'node:fs/promises';
import { delimiter, dirname, join } from 'node:path';
import { PIP_MIRROR_URLS } from '../../model/tts-types.js';
import { findPython, graphics, thisMachine } from './gptsovits-check.js';
import { OWN_MARK, syncInferYaml } from './gptsovits-device.js';
import { ARCHIVES, downloadModels, installable, missingFiles } from './gptsovits-models.js';
import { stopTree } from './process-tree.js';
const MAX_LOGS = 120;
const exists = (p) => access(p).then(() => true, () => false);
const firstLine = (error) => (error instanceof Error ? error.message : String(error));
/** 生成 pip / uv pip 的镜像参数（官方源返回空数组）。 */
export function pipMirrorArgs(pipMirror) {
    const url = PIP_MIRROR_URLS[pipMirror];
    return url ? ['--index-url', url] : [];
}
/**
 * 装 PyTorch 的几种办法，前一种不成换后一种。
 *
 * 版本要写死到 `+cu124` 这一截：只写 torch 的话，镜像站会给最新版，在 Windows 上那是不带显卡加速的。
 * 阿里云那一份只是一页文件列表，要用 `--find-links`。2.9 起读录音要另装 FFmpeg，所以都停在它前面。
 */
export function torchAttempts(device, pipMirror, platform, gpu = '') {
    if (device === 'mps' || (device === 'cpu' && platform !== 'linux'))
        return [['torch>=2.6,<2.9', 'torchaudio>=2.6,<2.9', ...pipMirrorArgs(pipMirror)]];
    // 50 系显卡要 CUDA 12.8 的
    const [tag, version] = device === 'cpu' ? ['cpu', '2.6.0'] : /\b50[5-9]0\b|blackwell/i.test(gpu) ? ['cu128', '2.7.1'] : ['cu124', '2.6.0'];
    const names = [`torch==${version}+${tag}`, `torchaudio==${version}+${tag}`];
    const official = [...names, '--index-url', `https://download.pytorch.org/whl/${tag}`];
    return pipMirror === 'pypi' ? [official] : [[...names, ...pipMirrorArgs(pipMirror), '--find-links', `https://mirrors.aliyun.com/pytorch-wheels/${tag}/`], official];
}
export class GptSovitsInstaller {
    #deps;
    #machine;
    #job = { state: 'idle', step: '', progress: 0, logs: [] };
    #logs = [];
    #turn;
    #last = Promise.resolve();
    constructor(deps = {}) {
        this.#deps = deps;
        this.#machine = deps.machine ?? thisMachine();
    }
    view() {
        return { ...this.#job, logs: [...this.#logs] };
    }
    #log(text) {
        const lines = text.replace(/\r/g, '\n').split('\n').map((l) => l.trimEnd()).filter(Boolean);
        this.#logs = [...this.#logs, ...lines].slice(-MAX_LOGS);
    }
    #set(turn, step, progress) {
        if (turn.stop.signal.aborted)
            throw new Error('cancelled');
        this.#job = { ...this.#job, step, progress };
    }
    #run(turn, cmd, args, cwd, env = {}) {
        if (turn.stop.signal.aborted)
            return Promise.reject(new Error('cancelled'));
        return new Promise((resolve, reject) => {
            this.#log(`$ ${cmd} ${args.join(' ')}`);
            const child = (this.#deps.spawnProcess ?? spawn)(cmd, args, {
                cwd,
                env: { ...process.env, PYTHONUNBUFFERED: '1', ...env },
                stdio: ['ignore', 'pipe', 'pipe'],
                windowsHide: true,
            });
            turn.child = child;
            child.stdout?.on('data', (chunk) => this.#log(chunk.toString('utf8')));
            child.stderr?.on('data', (chunk) => this.#log(chunk.toString('utf8')));
            child.once('error', reject);
            child.once('exit', (code, signal) => {
                turn.child = undefined;
                if (turn.stop.signal.aborted)
                    reject(new Error('cancelled'));
                else if (code === 0)
                    resolve();
                else
                    reject(new Error(`${cmd} exited with ${signal ? `signal ${signal}` : `code ${code ?? 'unknown'}`}`));
            });
        });
    }
    /** 从头装。已经装过一半的，接着装。 */
    start(store) {
        return this.#begin((turn) => this.#install(turn, store));
    }
    /** 已经装好了，只补下某个版本的模型。 */
    addModels(store, version) {
        return this.#begin(async (turn) => {
            await store.reload();
            await this.#models(turn, store.effectiveInstallDir(), version, store, [4, 98]);
        });
    }
    #begin(work) {
        if (this.#job.state === 'running')
            return this.view();
        const turn = { stop: new AbortController() };
        this.#turn = turn;
        this.#logs = [];
        this.#job = { state: 'running', step: 'env', progress: 2, logs: [] };
        this.#last = this.#last.then(async () => {
            try {
                await work(turn);
                if (this.#turn === turn)
                    this.#job = { state: 'done', step: 'done', progress: 100, logs: [] };
            }
            catch (error) {
                if (turn.stop.signal.aborted || this.#turn !== turn)
                    return;
                this.#log(`[error] ${firstLine(error)}`);
                this.#job = { ...this.#job, state: 'failed', error: firstLine(error) };
            }
        });
        return this.view();
    }
    cancel() {
        if (this.#job.state !== 'running')
            return this.view();
        this.#log('[dsh-grind] cancelled');
        this.#turn?.stop.abort();
        if (this.#turn?.child)
            stopTree(this.#turn.child);
        this.#job = { ...this.#job, state: 'cancelled' };
        return this.view();
    }
    /** 停下来，等手上的程序真停了再回，好放心删文件。 */
    async reset() {
        this.cancel();
        await this.#last;
        this.#logs = [];
        this.#job = { state: 'idle', step: '', progress: 0, logs: [] };
    }
    async #models(turn, installDir, version, store, [from, to]) {
        this.#set(turn, 'models', from);
        const { mirror } = store.config.gptsovits;
        let named = '';
        await downloadModels(installDir, await missingFiles(installDir, version), mirror, {
            signal: turn.stop.signal,
            ...(this.#deps.send ? { send: this.#deps.send } : {}),
            onProgress: (part, { path, size }) => {
                if (turn.stop.signal.aborted)
                    return;
                if (named !== path) {
                    named = path;
                    this.#log(`[dsh-grind] ${path} (${Math.max(1, Math.round(size / 1e6))} MB)`);
                }
                this.#job = { ...this.#job, progress: Math.round(from + (to - from) * part) };
            },
        });
    }
    async #install(turn, store) {
        await store.reload();
        const cfg = store.config.gptsovits;
        const installDir = store.effectiveInstallDir(cfg);
        const parentDir = dirname(installDir);
        const run = (cmd, args, cwd = installDir, env) => this.#run(turn, cmd, args, cwd, env);
        await mkdir(parentDir, { recursive: true, mode: 0o700 });
        // 1. 看看工具齐不齐
        this.#set(turn, 'env', 3);
        const windows = this.#machine.platform === 'win32';
        await run('git', ['--version'], parentDir).catch(() => { throw new Error('git is not installed'); });
        const hasUv = await run('uv', ['--version'], parentDir).then(() => true, () => false);
        const python = hasUv ? undefined : await findPython(this.#machine, this.#deps.run);
        if (!hasUv && !python)
            throw new Error('Python 3.10, 3.11 or 3.12 is not installed');
        const gpu = await graphics(this.#deps.run);
        const device = cfg.device !== 'auto' ? cfg.device : this.#machine.platform === 'darwin' ? 'mps' : gpu ? 'cuda' : 'cpu';
        const version = installable(cfg.version);
        this.#log(`[dsh-grind] ${this.#machine.platform}/${this.#machine.arch} device=${device} version=${version} mirror=${cfg.mirror} pip=${cfg.pipMirror}`);
        // 2. 拉代码
        this.#set(turn, 'repo', 6);
        if (await exists(join(installDir, '.git'))) {
            await run('git', ['pull', '--ff-only']).catch(() => this.#log('[dsh-grind] git pull skipped'));
        }
        else if (!(await exists(join(installDir, 'api_v2.py')))) {
            const branch = cfg.repoBranch.trim();
            await run('git', ['clone', '--depth', '1', ...(branch ? ['--branch', branch] : []), '--', cfg.repoUrl.trim() || 'https://github.com/RVC-Boss/GPT-SoVITS.git', installDir], parentDir);
        }
        await writeFile(join(installDir, OWN_MARK), '');
        // 3. 独立的 Python 环境，不动电脑上原来的
        this.#set(turn, 'venv', 12);
        const venv = join(installDir, '.venv');
        const bin = join(venv, windows ? 'Scripts' : 'bin');
        const venvPy = join(bin, windows ? 'python.exe' : 'python');
        if (!(await exists(venvPy))) {
            if (python)
                await run(python[0], [...python.slice(1), '-m', 'venv', '.venv']);
            else
                await run('uv', ['venv', '.venv', '--python', '>=3.10,<3.13']);
        }
        // 4. 依赖。有几个只有源码，要现编译，cmake 装在这个环境里就行
        this.#set(turn, 'deps', 16);
        const pipUrl = PIP_MIRROR_URLS[cfg.pipMirror];
        const env = { PATH: `${bin}${delimiter}${process.env.PATH ?? ''}`, ...(pipUrl ? { PIP_INDEX_URL: pipUrl, UV_DEFAULT_INDEX: pipUrl } : {}) };
        const install = (args) => (hasUv ? run('uv', ['pip', 'install', '--python', venvPy, ...args], installDir, env) : run(venvPy, ['-m', 'pip', 'install', ...args], installDir, env));
        const ways = torchAttempts(device, cfg.pipMirror, this.#machine.platform, gpu?.name);
        for (const [at, way] of ways.entries()) {
            try {
                await install(way);
                break;
            }
            catch (error) {
                if (turn.stop.signal.aborted || at === ways.length - 1)
                    throw error;
            }
        }
        this.#set(turn, 'deps', 34);
        await install(['cmake', ...pipMirrorArgs(cfg.pipMirror)]);
        if (await exists(join(installDir, 'extra-req.txt')))
            await install(['-r', 'extra-req.txt', '--no-deps', ...pipMirrorArgs(cfg.pipMirror)]);
        if (await exists(join(installDir, 'requirements.txt')))
            await install(['-r', 'requirements.txt', ...pipMirrorArgs(cfg.pipMirror)]);
        await install(['resampy', ...pipMirrorArgs(cfg.pipMirror)]);
        // 5. 模型
        await this.#models(turn, installDir, version, store, [50, 84]);
        for (const { file, unpack } of ARCHIVES) {
            const done = join(installDir, `.venv/${file.path.split('/').at(-1)}.done`);
            if (await exists(done))
                continue;
            this.#log(`[dsh-grind] ${file.path.split('/').at(-1)} (${Math.round(file.size / 1e6)} MB)`);
            await downloadModels(installDir, [file], cfg.mirror, {
                signal: turn.stop.signal, ...(this.#deps.send ? { send: this.#deps.send } : {}),
                onProgress: (part) => { if (!turn.stop.signal.aborted && file === ARCHIVES[0].file)
                    this.#job = { ...this.#job, progress: Math.round(84 + 11 * part) }; },
            });
            await run(venvPy, ['-c', unpack, join(installDir, file.path)]);
            await writeFile(done, '');
            await rm(join(installDir, file.path), { force: true });
        }
        // 6. 写回配置
        this.#set(turn, 'config', 98);
        await syncInferYaml(installDir, device, version);
        const at = (() => { try {
            return new URL(cfg.baseUrl);
        }
        catch {
            return new URL('http://127.0.0.1:9880');
        } })();
        const command = `"${venvPy}" api_v2.py -a ${at.hostname || '127.0.0.1'} -p ${at.port || '9880'}`;
        await store.updateGptSovits({ enabled: true, mode: 'local', installDir, command, version });
    }
}
//# sourceMappingURL=gptsovits-install.js.map