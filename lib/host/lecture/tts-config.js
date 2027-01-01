/**
 * 多来源 TTS 配置与参考音频的本机存储（`~/.dsh/diagnostic-tutor/tts.json` 与 `tts/voices/`）。
 *
 * - 配置文件用 `0o600` 原子写入，只留在本机。
 * - DSH 安装/修复会话可能会直接写 `tts.json`，每次读取前看一眼文件修改时间，变了就自动重新加载。
 * - 回给前端的视图绝不带明文 API Key，只给 `hasKey`。
 */
import { randomBytes } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { isAbsolute, join, resolve } from 'node:path';
import { GptSovitsConfigSchema, GptSovitsVoiceSchema, OpenAiTtsEndpointSchema, PIP_MIRROR_URLS, TtsConfigSchema, } from '../../model/tts.js';
import { lackedBy } from './gptsovits-models.js';
export const MAX_REF_AUDIO_BYTES = 20 * 1024 * 1024;
const MANAGED_REF_RE = /^ref-[0-9a-f]{16}\.(wav|mp3|ogg|flac|m4a|webm)$/;
export const defaultDataDir = () => join(process.env.DSH_HOME || join(homedir(), '.dsh'), 'diagnostic-tutor');
/** 根据文件头魔数识别音频格式，避免信任前端扩展名或写入非音频文件。 */
export function detectAudioFormat(bytes) {
    if (bytes.length < 12)
        return null;
    const head = bytes.toString('latin1', 0, 12);
    if (head.startsWith('RIFF') && head.slice(8, 12) === 'WAVE')
        return { ext: 'wav', mime: 'audio/wav' };
    if (head.startsWith('fLaC'))
        return { ext: 'flac', mime: 'audio/flac' };
    if (head.startsWith('OggS'))
        return { ext: 'ogg', mime: 'audio/ogg' };
    if (head.startsWith('ID3') || (bytes[0] === 0xff && ((bytes[1] ?? 0) & 0xe0) === 0xe0))
        return { ext: 'mp3', mime: 'audio/mpeg' };
    if (head.slice(4, 8) === 'ftyp')
        return { ext: 'm4a', mime: 'audio/mp4' };
    if (bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3)
        return { ext: 'webm', mime: 'audio/webm' };
    return null;
}
export const isManagedRefAudio = (ref) => MANAGED_REF_RE.test(ref);
export function makeId(prefix) {
    return `${prefix}-${randomBytes(4).toString('hex')}`;
}
export class TtsStore {
    dir;
    #config = TtsConfigSchema.parse({});
    #mtimeMs = -1;
    constructor(dir = defaultDataDir()) {
        this.dir = dir;
    }
    get configPath() { return join(this.dir, 'tts.json'); }
    get voicesDir() { return join(this.dir, 'tts', 'voices'); }
    get communityDir() { return join(this.dir, 'tts', 'community'); }
    get defaultGptSovitsDir() { return join(this.dir, 'tts', 'gpt-sovits'); }
    async open() {
        await this.reload(true);
        return this;
    }
    /** 文件在外部（比如 DSH 安装会话）改过时自动重新读入。 */
    async reload(force = false) {
        try {
            const info = await stat(this.configPath);
            if (!force && info.mtimeMs === this.#mtimeMs)
                return this.#config;
            const parsed = TtsConfigSchema.parse(JSON.parse(await readFile(this.configPath, 'utf8')));
            this.#config = parsed;
            this.#mtimeMs = info.mtimeMs;
        }
        catch {
            if (force) {
                this.#config = TtsConfigSchema.parse({});
                this.#mtimeMs = -1;
            }
        }
        return this.#config;
    }
    get config() { return this.#config; }
    effectiveInstallDir(cfg = this.#config.gptsovits) {
        return cfg.installDir.trim() || this.defaultGptSovitsDir;
    }
    async hasManagedInstallDir() {
        return stat(this.defaultGptSovitsDir).then(() => true, () => false);
    }
    /** 卸载本机托管目录或重置连接配置；只允许删除插件默认托管目录，绝不误删外部目录。 */
    async resetGptSovits(options = {}) {
        await this.reload();
        const current = this.#config.gptsovits;
        let deletedFiles = false;
        const usesManagedDir = !current.installDir.trim() || resolve(current.installDir.trim()) === resolve(this.defaultGptSovitsDir);
        if (options.deleteFiles && usesManagedDir && (await this.hasManagedInstallDir())) {
            await rm(this.defaultGptSovitsDir, { recursive: true, force: true });
            deletedFiles = true;
        }
        const oldVoices = current.voices;
        const nextVoices = options.deleteVoices ? [] : oldVoices;
        const next = GptSovitsConfigSchema.parse({
            ...current,
            enabled: false,
            mode: 'local',
            installDir: '',
            command: '',
            apiKey: undefined,
            voices: nextVoices,
        });
        await this.#write({ ...this.#config, gptsovits: next });
        if (options.deleteVoices) {
            for (const v of oldVoices)
                await this.deleteManagedAudio(v.refAudio);
        }
        return { deletedFiles };
    }
    /** 解析参考音频的本机绝对路径；托管文件名绝不允许走出 `voicesDir`。 */
    resolveRefAudio(refAudio) {
        if (isManagedRefAudio(refAudio)) {
            const target = resolve(this.voicesDir, refAudio);
            const root = resolve(this.voicesDir);
            return target.startsWith(`${root}/`) || target.startsWith(`${root}\\`) ? target : null;
        }
        return isAbsolute(refAudio) ? refAudio : null;
    }
    async saveRefAudio(bytes) {
        if (bytes.length === 0 || bytes.length > MAX_REF_AUDIO_BYTES)
            throw new Error('invalid-audio-size');
        const detected = detectAudioFormat(bytes);
        if (!detected)
            throw new Error('unsupported-audio');
        const refAudio = `ref-${randomBytes(8).toString('hex')}.${detected.ext}`;
        await mkdir(this.voicesDir, { recursive: true, mode: 0o700 });
        const file = join(this.voicesDir, refAudio);
        await writeFile(`${file}.part`, bytes, { mode: 0o600 });
        await rename(`${file}.part`, file);
        return { refAudio, mime: detected.mime };
    }
    async readManagedAudio(refAudio) {
        if (!isManagedRefAudio(refAudio))
            return null;
        const file = this.resolveRefAudio(refAudio);
        if (!file)
            return null;
        try {
            const bytes = await readFile(file);
            const detected = detectAudioFormat(bytes);
            return { bytes, mime: detected?.mime ?? 'application/octet-stream' };
        }
        catch {
            return null;
        }
    }
    async deleteManagedAudio(refAudio) {
        if (!isManagedRefAudio(refAudio))
            return;
        const file = this.resolveRefAudio(refAudio);
        if (file)
            await rm(file, { force: true }).catch(() => undefined);
    }
    async updateGptSovits(patch) {
        await this.reload();
        const current = this.#config.gptsovits;
        const defined = Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined));
        const nextKey = patch.apiKey === undefined ? current.apiKey : (patch.apiKey.trim() || undefined);
        const next = GptSovitsConfigSchema.parse({
            ...current,
            ...defined,
            apiKey: nextKey,
            voices: current.voices,
        });
        await this.#write({ ...this.#config, gptsovits: next });
        return next;
    }
    async upsertGptSovitsVoice(input) {
        await this.reload();
        const id = input.id?.trim() || makeId('gs');
        const voice = GptSovitsVoiceSchema.parse({
            ...input,
            id,
            gptWeights: input.gptWeights?.trim() || undefined,
            sovitsWeights: input.sovitsWeights?.trim() || undefined,
            modelVersion: input.modelVersion && input.modelVersion !== 'auto' ? input.modelVersion : undefined,
            refFileName: input.refFileName?.trim() || undefined,
        });
        const existing = this.#config.gptsovits.voices.find((one) => one.id === id);
        const voices = existing
            ? this.#config.gptsovits.voices.map((one) => (one.id === id ? voice : one))
            : [...this.#config.gptsovits.voices, voice];
        await this.#write({ ...this.#config, gptsovits: { ...this.#config.gptsovits, voices } });
        if (existing && existing.refAudio !== voice.refAudio && !voices.some((one) => one.refAudio === existing.refAudio)) {
            await this.deleteManagedAudio(existing.refAudio);
        }
        return voice;
    }
    async deleteGptSovitsVoice(id) {
        await this.reload();
        const target = this.#config.gptsovits.voices.find((one) => one.id === id);
        if (!target)
            return false;
        const voices = this.#config.gptsovits.voices.filter((one) => one.id !== id);
        await this.#write({ ...this.#config, gptsovits: { ...this.#config.gptsovits, voices } });
        if (!voices.some((one) => one.refAudio === target.refAudio)) {
            await this.deleteManagedAudio(target.refAudio);
        }
        return true;
    }
    async upsertOpenAiEndpoint(input) {
        await this.reload();
        const id = input.id?.trim() || makeId('oa');
        const existing = this.#config.openai.find((one) => one.id === id);
        const apiKey = input.apiKey === undefined ? existing?.apiKey : (input.apiKey.trim() || undefined);
        const voices = input.voices.map((voice) => ({
            ...voice,
            id: voice.id?.trim() || makeId('v'),
            model: voice.model?.trim() || undefined,
        }));
        const endpoint = OpenAiTtsEndpointSchema.parse({
            ...input,
            id,
            apiKey,
            voices,
        });
        const openai = existing
            ? this.#config.openai.map((one) => (one.id === id ? endpoint : one))
            : [...this.#config.openai, endpoint];
        await this.#write({ ...this.#config, openai });
        return endpoint;
    }
    async deleteOpenAiEndpoint(id) {
        await this.reload();
        if (!this.#config.openai.some((one) => one.id === id))
            return false;
        const openai = this.#config.openai.filter((one) => one.id !== id);
        await this.#write({ ...this.#config, openai });
        return true;
    }
    toGptSovitsView(status, install = { state: 'idle', step: '', progress: 0, logs: [] }, hasManagedFiles = false, models) {
        const gs = this.#config.gptsovits;
        return {
            enabled: gs.enabled,
            mode: gs.mode,
            baseUrl: gs.baseUrl,
            installDir: gs.installDir,
            defaultInstallDir: this.defaultGptSovitsDir,
            command: gs.command,
            version: gs.version,
            device: gs.device,
            mirror: gs.mirror,
            pipMirror: gs.pipMirror,
            repoUrl: gs.repoUrl,
            repoBranch: gs.repoBranch,
            idleMinutes: gs.idleMinutes,
            hasKey: Boolean(gs.apiKey),
            hasManagedFiles,
            status,
            install,
            ...(models ? { models } : {}),
            voices: gs.voices.map((voice) => {
                const lacks = lackedBy(voice, gs.version, models);
                return { ...voice, managedAudio: isManagedRefAudio(voice.refAudio), ...(lacks ? { lacks } : {}) };
            }),
        };
    }
    toOpenAiViews() {
        return this.#config.openai.map(({ apiKey, ...rest }) => ({ ...rest, hasKey: Boolean(apiKey) }));
    }
    async #write(next) {
        const valid = TtsConfigSchema.parse(next);
        await mkdir(this.dir, { recursive: true, mode: 0o700 });
        const file = this.configPath;
        await writeFile(`${file}.part`, `${JSON.stringify(valid, null, 2)}\n`, { mode: 0o600 });
        await rename(`${file}.part`, file);
        this.#config = valid;
        this.#mtimeMs = (await stat(file).catch(() => undefined))?.mtimeMs ?? Date.now();
    }
}
/** 生成交给普通 DSH 会话执行 GPT-SoVITS 安装或排错的结构化任务说明。 */
export function buildGptSovitsPrompt(input) {
    const { mode, locale, configPath, installDir, baseUrl, version, device = 'auto', mirror = 'modelscope-first', pipMirror = 'aliyun', repoUrl, repoBranch, command, lastError, logs = [] } = input;
    const pipUrl = PIP_MIRROR_URLS[pipMirror];
    const parsedUrl = (() => { try {
        return new URL(baseUrl);
    }
    catch {
        return new URL('http://127.0.0.1:9880');
    } })();
    const host = parsedUrl.hostname || '127.0.0.1';
    const port = parsedUrl.port || '9880';
    const recentLogs = logs.slice(-30).join('\n');
    if (locale === 'en') {
        const heading = mode === 'repair'
            ? 'Please diagnose and repair my local GPT-SoVITS TTS service for the DSH-Grind learning plugin.'
            : 'Please install and configure a local GPT-SoVITS TTS service for the DSH-Grind learning plugin.';
        return [
            heading,
            '',
            '## Target Parameters',
            `- Install directory: \`${installDir}\``,
            `- Target API address: \`${baseUrl}\` (host \`${host}\`, port \`${port}\`)`,
            `- Preferred pretrained model version: \`${version}\` (use \`v2Pro\` if this machine is too weak for it)`,
            `- Accelerator / download mirror: device=\`${device}\`, mirror=\`${mirror}\`, pipMirror=\`${pipMirror}\`${pipUrl ? ` (\`${pipUrl}\`)` : ''}`,
            ...(repoUrl ? [`- Code repo: \`${repoUrl}\`${repoBranch ? ` (branch \`${repoBranch}\`)` : ''}`] : []),
            `- Plugin config file to update on completion: \`${configPath}\``,
            ...(command ? [`- Current launch command: \`${command}\``] : []),
            ...(lastError ? [`- Last observed error: \`${lastError}\``] : []),
            ...(recentLogs ? ['', '## Recent Process / Script Logs', '```', recentLogs, '```'] : []),
            '',
            '## Steps',
            '0. First tell me whether this machine can run it, what you will download, how big it is and where it goes. Wait for my yes before downloading anything.',
            '1. Inspect OS, GPU/MPS, `git`, `ffmpeg`, and `python`/`uv`/`conda`; reuse or clone `RVC-Boss/GPT-SoVITS` in the install directory, fix any Python/PyTorch dependency conflicts, and set `device` (`cuda` with `is_half: true`, `mps` with `is_half: false` and `PYTORCH_ENABLE_MPS_FALLBACK=1`, or `cpu` with `is_half: false`) in `GPT_SoVITS/configs/tts_infer.yaml`.',
            '2. Download pretrained models strictly prioritizing **ModelScope (魔搭)** (`modelscope` CLI/SDK), only falling back to `HF_ENDPOINT=https://hf-mirror.com` / HuggingFace if `mirror !== "modelscope-only"` and a file is missing.',
            `3. Verify \`api_v2.py\` starts cleanly on \`${host}:${port}\` and responds on \`GET ${baseUrl}/openapi.json\`.`,
            `4. Merge and write verified \`gptsovits\` fields (\`enabled: true\`, \`mode: "local"\`, \`installDir\`, \`baseUrl\`, \`version\`, \`device\`, \`mirror\`, and exact \`command\` with absolute venv python path) into \`${configPath}\` while preserving existing \`voices\` and \`openai\` entries.`,
        ].join('\n');
    }
    const heading = mode === 'repair'
        ? '请帮我排查并修复 DSH-Grind 学习插件使用的本机 GPT-SoVITS 语音合成服务（内置安装或启动脚本遇到了错误）。'
        : '请帮我为 DSH-Grind 学习插件在本机安装并配置 GPT-SoVITS 语音合成服务。';
    return [
        heading,
        '',
        '## 目标参数',
        `- 安装目录：\`${installDir}\``,
        `- 目标 API 地址：\`${baseUrl}\`（监听 \`${host}\`，端口 \`${port}\`）`,
        `- 首选底模版本：\`${version}\`（带不动就改用 \`v2Pro\`；要兼容社区 \`.ckpt\`/\`.pth\` 权重）`,
        `- 加速设备 / 下载源：device=\`${device}\`，模型源=\`${mirror}\`，pip 镜像=\`${pipMirror}\`${pipUrl ? `（\`${pipUrl}\`）` : ''}`,
        ...(repoUrl ? [`- 代码仓库：\`${repoUrl}\`${repoBranch ? `（分支 \`${repoBranch}\`）` : ''}`] : []),
        `- 完成后需回写的插件配置文件：\`${configPath}\``,
        ...(command ? [`- 当前启动命令：\`${command}\``] : []),
        ...(lastError ? [`- 最近一次报错：\`${lastError}\``] : []),
        ...(recentLogs ? ['', '## 最近脚本 / 进程日志', '```', recentLogs, '```'] : []),
        '',
        '## 执行要求',
        '0. 先告诉我这台电脑带不带得动、要下载什么、有多大、放在哪，等我说可以再下载。',
        '1. 检查系统与加速设备（macOS MPS / CUDA / CPU）、`git`、`ffmpeg` 与 `python`/`uv`/`conda`；复用或克隆目标目录里的 `GPT-SoVITS`，解决独立虚拟环境与 PyTorch/依赖冲突，并把 `GPT_SoVITS/configs/tts_infer.yaml` 的 `device` 与 `is_half` 配置正确（CUDA 用 `device: cuda` + `is_half: true`，macOS MPS 用 `device: mps` + `is_half: false` 并启用 `PYTORCH_ENABLE_MPS_FALLBACK=1`，仅 CPU 用 `device: cpu` + `is_half: false`）。',
        '2. **严格优先魔搭 ModelScope** 拉取对应版本的底模和基础模型（Chinese-HuBERT、Chinese-RoBERTa、声码器等）；仅当 `mirror` 允许回退且魔搭缺少必需文件时再用 `HF_ENDPOINT=https://hf-mirror.com` 补齐。',
        `3. 验证 \`api_v2.py -a ${host} -p ${port}\` 能正常启动并响应 \`GET ${baseUrl}/openapi.json\`。`,
        `4. 读取 \`${configPath}\`（务必保留已有 \`gptsovits.voices\` 与 \`openai\`），把验证通过的 \`enabled: true\`、\`mode: "local"\`、\`installDir\`、\`baseUrl\`、\`version\`、\`device\`、\`mirror\` 及使用虚拟环境绝对路径 Python 的 \`command\` 合并写回，并汇报结果。`,
    ].join('\n');
}
//# sourceMappingURL=tts-config.js.map