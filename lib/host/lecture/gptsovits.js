/**
 * GPT-SoVITS 本地进程托管与推理客户端（对接 `api_v2.py`）。
 *
 * - 本地模式按需自动拉起 `api_v2.py`，空闲满指定分钟数后自动停掉释放显存/内存，插件卸载时一并清理。
 * - 串行优先队列：本地推理一次只跑一句，正在播放的句子排在后台预取前面，不把显卡或内存打爆。
 * - 支持按音色按需切换 `.ckpt` / `.pth` 自定义权重，避免重复重载。
 */
import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import { join } from 'node:path';
import { inferVoiceVersion } from '../../model/tts.js';
import { findVenvPython, resolveGptSovitsDevice, syncInferYaml } from './gptsovits-device.js';
import { baseWeights, installable } from './gptsovits-models.js';
import { stopTree } from './process-tree.js';
const PROBE_TIMEOUT_MS = 3_000;
const START_POLL_MS = 800;
const START_TIMEOUT_MS = 90_000;
const SYNTH_TIMEOUT_MS = 60_000;
const WEIGHT_TIMEOUT_MS = 45_000;
const MAX_LOGS = 80;
export class GptSovitsError extends Error {
    code;
    constructor(code, message) {
        super(message ?? code);
        this.code = code;
    }
}
const exists = async (path) => access(path).then(() => true, () => false);
/** 从安装目录探测常见虚拟环境里的 Python 路径。 */
export async function detectLaunchCommand(installDir, baseUrl) {
    const apiScript = join(installDir, 'api_v2.py');
    if (!(await exists(apiScript)))
        return null;
    const python = await findVenvPython(installDir);
    if (!python)
        return null;
    const url = (() => { try {
        return new URL(baseUrl);
    }
    catch {
        return new URL('http://127.0.0.1:9880');
    } })();
    const host = url.hostname || '127.0.0.1';
    const port = url.port || '9880';
    return `"${python}" api_v2.py -a ${host} -p ${port}`;
}
/** 它报错时说了什么，接在后面。 */
function detailOf(raw) {
    let detail = raw.trim();
    try {
        const parsed = JSON.parse(detail);
        const said = [parsed.Exception, parsed.detail, parsed.message].find((one) => typeof one === 'string' && one.trim());
        if (typeof said === 'string')
            detail = said.trim();
    }
    catch { /* 不是 JSON，就用原文 */ }
    return detail ? `: ${detail.slice(0, 240)}` : '';
}
export class GptSovitsRuntime {
    #send;
    #spawn;
    #startTimeoutMs;
    #pollMs;
    #synthTimeoutMs;
    #child = null;
    #ready = false;
    #activeDevice;
    #starting = null;
    #idleTimer = null;
    #logs = [];
    #lastError;
    #loadedGpt;
    #loadedSovits;
    #loadedUrl;
    #queue = [];
    #runningTask = false;
    constructor(options = {}) {
        this.#send = options.send ?? fetch;
        this.#spawn = options.spawnProcess ?? spawn;
        this.#startTimeoutMs = options.startTimeoutMs ?? START_TIMEOUT_MS;
        this.#pollMs = options.pollMs ?? START_POLL_MS;
        this.#synthTimeoutMs = options.synthTimeoutMs ?? SYNTH_TIMEOUT_MS;
    }
    get logs() { return this.#logs; }
    get managed() { return this.#child !== null && this.#child.exitCode === null && !this.#child.killed; }
    #appendLog(chunk) {
        const lines = String(chunk).replace(/\r/g, '\n').split('\n').map((line) => line.trimEnd()).filter(Boolean);
        if (lines.length === 0)
            return;
        this.#logs.push(...lines);
        if (this.#logs.length > MAX_LOGS)
            this.#logs = this.#logs.slice(-MAX_LOGS);
    }
    async isInstalled(config, installDir) {
        if (config.mode === 'remote')
            return config.enabled && config.baseUrl.trim().length > 0;
        if (config.command.trim().length > 0 && (await exists(installDir)))
            return true;
        return (await exists(join(installDir, 'api_v2.py'))) && (await findVenvPython(installDir)) !== null;
    }
    /** 快速探测 `api_v2.py` 是否已在监听。只要收到 HTTP 响应即认为服务已起来。 */
    async probe(baseUrl) {
        const root = baseUrl.replace(/\/+$/, '');
        for (const path of ['/openapi.json', '/']) {
            try {
                const reply = await this.#send(`${root}${path}`, {
                    method: 'GET',
                    redirect: 'error',
                    signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
                });
                if (reply.status > 0)
                    return true;
            }
            catch {
                // 尝试下一个路径
            }
        }
        return false;
    }
    async status(config, installDir) {
        const installed = await this.isInstalled(config, installDir);
        const managed = this.managed;
        if (this.#starting)
            return { phase: 'starting', reachable: false, managed, lastError: this.#lastError, logs: [...this.#logs] };
        if (managed && this.#ready && (this.#runningTask || this.#queue.length > 0)) {
            return { phase: 'running', reachable: true, managed: true, activeDevice: this.#activeDevice, logs: [...this.#logs] };
        }
        const reachable = config.baseUrl ? await this.probe(config.baseUrl) : false;
        if (reachable) {
            if (managed)
                this.#ready = true;
            return { phase: 'running', reachable: true, managed, activeDevice: this.#activeDevice, logs: [...this.#logs] };
        }
        if (!installed)
            return { phase: 'uninstalled', reachable: false, managed: false, lastError: this.#lastError, logs: [...this.#logs] };
        if (this.#lastError)
            return { phase: 'error', reachable: false, managed: false, lastError: this.#lastError, logs: [...this.#logs] };
        return { phase: 'stopped', reachable: false, managed: false, logs: [...this.#logs] };
    }
    /** 刷新空闲自动关闭计时器（默认连续 20 分钟无使用后停止；合成/排队中绝不误杀）。 */
    touch(idleMinutes) {
        if (this.#idleTimer) {
            clearTimeout(this.#idleTimer);
            this.#idleTimer = null;
        }
        if (!this.managed || idleMinutes <= 0)
            return;
        this.#idleTimer = setTimeout(() => {
            if (this.#runningTask || this.#queue.length > 0 || this.#starting) {
                this.touch(idleMinutes);
                return;
            }
            this.#appendLog(`[dsh-grind] idle for ${idleMinutes}m, stopping GPT-SoVITS to free memory`);
            void this.stop();
        }, idleMinutes * 60_000);
        this.#idleTimer.unref?.();
    }
    /**
     * 念这个声音要换上哪几份权重；不用换，回空的。
     * 没带权重的声音要用基础模型：前面念过别的声音的话，得换回去，不然会带着上一个声音的腔调。
     */
    #weightsFor(config, voice) {
        if (!voice)
            return [];
        const same = this.#loadedUrl === config.baseUrl.replace(/\/+$/, '');
        const [gpt, sovits] = same ? [this.#loadedGpt, this.#loadedSovits] : [];
        // 装在别的机器上的，不知道它的基础模型放哪，只能不动
        const base = config.mode === 'local' && config.version !== 'auto' && config.version !== 'v2' ? baseWeights(installable(config.version)) : undefined;
        const next = { gpt: voice.gptWeights ?? (gpt ? base?.gpt : undefined), sovits: voice.sovitsWeights ?? (sovits ? base?.sovits : undefined) };
        return [
            ...(next.gpt && next.gpt !== gpt ? [['gpt', next.gpt]] : []),
            ...(next.sovits && next.sovits !== sovits ? [['sovits', next.sovits]] : []),
        ];
    }
    async isReadyFor(config, voice) {
        if (this.#starting)
            return false;
        const up = (this.managed && this.#ready) || (config.baseUrl ? await this.probe(config.baseUrl) : false);
        if (!up)
            return false;
        if (this.managed)
            this.#ready = true;
        return this.#weightsFor(config, voice).length === 0;
    }
    async prepare(config, installDir, voice) {
        await this.ensureRunning(config, installDir);
        if (voice && this.#weightsFor(config, voice).length > 0) {
            await this.enqueue('play', () => this.#syncWeights(config, voice));
        }
        this.touch(config.idleMinutes);
    }
    /** 按需确保服务在线。本地模式会拉起子进程并阻塞等待直到就绪或失败。 */
    async ensureRunning(config, installDir) {
        if (this.managed && this.#ready) {
            this.touch(config.idleMinutes);
            return;
        }
        if (await this.probe(config.baseUrl)) {
            this.#lastError = undefined;
            if (this.managed)
                this.#ready = true;
            this.touch(config.idleMinutes);
            return;
        }
        if (config.mode === 'remote') {
            this.#lastError = `cannot reach remote GPT-SoVITS at ${config.baseUrl}`;
            throw new GptSovitsError('offline', this.#lastError);
        }
        if (this.#starting) {
            await this.#starting;
            this.touch(config.idleMinutes);
            return;
        }
        this.#starting = this.#launch(config, installDir).finally(() => { this.#starting = null; });
        await this.#starting;
        this.touch(config.idleMinutes);
    }
    async #launch(config, installDir) {
        this.#lastError = undefined;
        const command = config.command.trim() || (await detectLaunchCommand(installDir, config.baseUrl));
        if (!command) {
            this.#lastError = `GPT-SoVITS is not installed in ${installDir}`;
            throw new GptSovitsError('not-configured', this.#lastError);
        }
        if (!(await exists(installDir))) {
            this.#lastError = `install directory not found: ${installDir}`;
            throw new GptSovitsError('not-configured', this.#lastError);
        }
        this.#logs = [];
        this.#ready = false;
        this.#loadedGpt = undefined;
        this.#loadedSovits = undefined;
        this.#loadedUrl = config.baseUrl;
        const device = await resolveGptSovitsDevice(config.device, installDir, command);
        this.#activeDevice = device;
        await syncInferYaml(installDir, device, config.version).catch((error) => this.#appendLog(`[dsh-grind] could not update tts_infer.yaml: ${String(error)}`));
        this.#appendLog(`[dsh-grind] starting on device=${device} (is_half=${device === 'cuda'}): ${command}`);
        const spawnCmd = process.platform !== 'win32' && !command.startsWith('exec ') && !/[;&|]/.test(command) ? `exec ${command}` : command;
        const env = { ...process.env, PYTHONUNBUFFERED: '1', ...(device === 'mps' ? { PYTORCH_ENABLE_MPS_FALLBACK: '1' } : {}) };
        const child = this.#spawn(spawnCmd, { cwd: installDir, shell: true, stdio: ['ignore', 'pipe', 'pipe'], env });
        this.#child = child;
        let exited = null;
        child.stdout?.on('data', (chunk) => this.#appendLog(chunk));
        child.stderr?.on('data', (chunk) => this.#appendLog(chunk));
        child.once('error', (error) => { exited = error.message; this.#appendLog(`[dsh-grind] spawn error: ${error.message}`); });
        child.once('exit', (code, signal) => {
            if (this.#child === child) {
                this.#child = null;
                this.#ready = false;
            }
            exited = signal ? `exited by signal ${signal}` : `exited with code ${code ?? 'unknown'}`;
            this.#appendLog(`[dsh-grind] process ${exited}`);
        });
        const deadline = Date.now() + this.#startTimeoutMs;
        while (Date.now() < deadline) {
            if (exited !== null) {
                const tail = this.#logs.filter((line) => !line.startsWith('[dsh-grind]')).at(-1);
                this.#lastError = tail ? `${exited}: ${tail}` : exited;
                throw new GptSovitsError('failed', this.#lastError);
            }
            if (await this.probe(config.baseUrl)) {
                this.#lastError = undefined;
                this.#ready = true;
                return;
            }
            await new Promise((resolve) => setTimeout(resolve, this.#pollMs));
        }
        await this.stop();
        this.#lastError = `GPT-SoVITS did not become ready within ${Math.round(this.#startTimeoutMs / 1000)}s`;
        throw new GptSovitsError('busy', this.#lastError);
    }
    async stop() {
        if (this.#idleTimer) {
            clearTimeout(this.#idleTimer);
            this.#idleTimer = null;
        }
        const child = this.#child;
        this.#child = null;
        this.#ready = false;
        this.#activeDevice = undefined;
        this.#loadedGpt = undefined;
        this.#loadedSovits = undefined;
        this.#lastError = undefined;
        if (!child || child.exitCode !== null || child.killed)
            return;
        await new Promise((resolve) => {
            const killTimer = setTimeout(() => { stopTree(child, true); resolve(); }, 3000);
            killTimer.unref?.();
            child.once('exit', () => { clearTimeout(killTimer); resolve(); });
            stopTree(child);
        });
    }
    dispose() {
        void this.stop();
    }
    /** 串行队列：正在讲的句子（`play`）永远插到预取（`prefetch`）前面。 */
    enqueue(priority, run) {
        return new Promise((resolve, reject) => {
            const item = { priority, run, resolve: resolve, reject };
            if (priority === 'play') {
                const firstPrefetch = this.#queue.findIndex((queued) => queued.priority === 'prefetch');
                if (firstPrefetch >= 0)
                    this.#queue.splice(firstPrefetch, 0, item);
                else
                    this.#queue.push(item);
            }
            else {
                this.#queue.push(item);
            }
            this.#drain();
        });
    }
    #drain() {
        if (this.#runningTask)
            return;
        const next = this.#queue.shift();
        if (!next)
            return;
        this.#runningTask = true;
        void next.run().then((value) => next.resolve(value), (error) => next.reject(error)).finally(() => {
            this.#runningTask = false;
            this.#drain();
        });
    }
    #headers(config, extra = {}) {
        return {
            ...extra,
            ...(config.apiKey ? { authorization: `Bearer ${config.apiKey}` } : {}),
        };
    }
    async #syncWeights(config, voice) {
        const root = config.baseUrl.replace(/\/+$/, '');
        if (this.#loadedUrl !== root) {
            this.#loadedUrl = root;
            this.#loadedGpt = undefined;
            this.#loadedSovits = undefined;
        }
        for (const [kind, path] of this.#weightsFor(config, voice)) {
            const res = await this.#send(`${root}/set_${kind}_weights?weights_path=${encodeURIComponent(path)}`, {
                method: 'GET',
                redirect: 'error',
                headers: this.#headers(config),
                signal: AbortSignal.timeout(WEIGHT_TIMEOUT_MS),
            });
            if (!res.ok)
                throw new GptSovitsError('failed', `set_${kind}_weights failed (${res.status})${detailOf(await res.text().catch(() => ''))}`);
            if (kind === 'gpt')
                this.#loadedGpt = path;
            else
                this.#loadedSovits = path;
        }
    }
    async synthesize(config, installDir, voice, refAudioPath, text, locale, priority = 'play') {
        await this.ensureRunning(config, installDir);
        return this.enqueue(priority, async () => {
            this.touch(config.idleMinutes);
            await this.#syncWeights(config, voice);
            const root = config.baseUrl.replace(/\/+$/, '');
            const textLang = voice.textLang === 'auto' ? locale : voice.textLang;
            const isV4 = inferVoiceVersion(voice, config.version) === 'v4';
            try {
                const reply = await this.#send(`${root}/tts`, {
                    method: 'POST',
                    redirect: 'error',
                    signal: AbortSignal.timeout(this.#synthTimeoutMs),
                    headers: this.#headers(config, { 'content-type': 'application/json' }),
                    body: JSON.stringify({
                        text,
                        text_lang: textLang,
                        ref_audio_path: refAudioPath,
                        prompt_text: voice.promptText,
                        prompt_lang: voice.promptLang,
                        media_type: 'wav',
                        streaming_mode: false,
                        ...(isV4 ? { sample_steps: 8 } : {}),
                    }),
                });
                if (!reply.ok) {
                    this.#lastError = `GPT-SoVITS HTTP ${reply.status}${detailOf(await reply.text().catch(() => ''))}`;
                    throw new GptSovitsError(reply.status === 503 || reply.status === 429 ? 'busy' : 'failed', this.#lastError);
                }
                const wav = Buffer.from(await reply.arrayBuffer());
                if (wav.length < 44)
                    throw new GptSovitsError('failed', 'empty audio response');
                this.touch(config.idleMinutes);
                return wav;
            }
            catch (error) {
                if (error instanceof GptSovitsError)
                    throw error;
                if (error instanceof Error && error.name === 'TimeoutError') {
                    this.#lastError = 'GPT-SoVITS synthesis timed out';
                    throw new GptSovitsError('busy', this.#lastError);
                }
                this.#lastError = 'could not reach GPT-SoVITS';
                throw new GptSovitsError('offline', this.#lastError);
            }
        });
    }
}
//# sourceMappingURL=gptsovits.js.map