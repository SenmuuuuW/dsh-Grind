/**
 * 多来源 TTS 的纯类型、常量与解析工具（不含 `zod`，供浏览器端与宿主端共用）。
 */
import { CLOUD_VOICES } from './lecture/timing.js';
export const TTS_PROVIDERS = ['system', 'sapi', 'deepseek', 'gptsovits', 'openai'];
export const GPTSOVITS_LANGS = ['zh', 'en', 'ja', 'ko', 'yue', 'auto'];
export const GPTSOVITS_VERSIONS = ['v5turbo', 'v4', 'v2Pro', 'v2ProPlus', 'v2', 'auto'];
/** 插件能帮着装的版本。别的只能连已经装好的。 */
export const GPTSOVITS_INSTALLABLE = ['v2Pro', 'v2ProPlus', 'v4', 'v5turbo'];
export const GPTSOVITS_DEVICES = ['auto', 'cuda', 'mps', 'cpu'];
export const GPTSOVITS_MIRRORS = ['modelscope-first', 'modelscope-only', 'hf-mirror'];
export const GPTSOVITS_PIP_MIRRORS = ['aliyun', 'tuna', 'ustc', 'sjtu', 'pypi'];
export const PIP_MIRROR_URLS = {
    tuna: 'https://pypi.tuna.tsinghua.edu.cn/simple',
    aliyun: 'https://mirrors.aliyun.com/pypi/simple',
    ustc: 'https://pypi.mirrors.ustc.edu.cn/simple',
    sjtu: 'https://mirror.sjtu.edu.cn/pypi/web/simple',
    pypi: '',
};
export const OPENAI_FORMATS = ['wav', 'mp3', 'opus', 'aac', 'flac'];
export const SAFE_TTS_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
/** 判断是否为本机或局域网主机（允许明文 HTTP 连本机或家里另一台显卡机）。 */
export function isLocalOrLanHost(hostname) {
    const host = hostname.replace(/^\[|\]$/g, '').toLowerCase();
    if (host === 'localhost' || host === '127.0.0.1' || host === '::1' || host.endsWith('.local'))
        return true;
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
    if (!m)
        return false;
    const [a, b, c, d] = m.slice(1).map(Number);
    if ([a, b, c, d].some((n) => n === undefined || n < 0 || n > 255))
        return false;
    if (a === 10 || a === 127)
        return true;
    if (a === 192 && b === 168)
        return true;
    if (a === 172 && b >= 16 && b <= 31)
        return true;
    if (a === 169 && b === 254)
        return true;
    return false;
}
/** 只放行 HTTPS，以及指向本机或局域网的 HTTP，拦住 file:// 或公网明文 HTTP。 */
export function isAllowedTtsUrl(raw) {
    try {
        const url = new URL(raw);
        if (url.protocol === 'https:')
            return url.hostname.length > 0;
        if (url.protocol === 'http:')
            return isLocalOrLanHost(url.hostname);
        return false;
    }
    catch {
        return false;
    }
}
/** 推断音色实际使用的 GPT-SoVITS 模型架构版本（显式配置优先，其次从权重/来源路径自动识别，否则回退底模版本）。 */
export function inferVoiceVersion(voice, fallbackVersion) {
    if (voice.modelVersion && voice.modelVersion !== 'auto')
        return voice.modelVersion;
    const probe = [voice.sovitsWeights, voice.gptWeights, voice.source].filter(Boolean).join(' ');
    if (probe) {
        if (/v5turbo/i.test(probe))
            return 'v5turbo';
        if (/v2proplus/i.test(probe))
            return 'v2ProPlus';
        if (/v2pro/i.test(probe))
            return 'v2Pro';
        if (/(?:^|[/\\_\-.])v4(?:$|[/\\_\-.])|s2Gv4/i.test(probe))
            return 'v4';
        if (/(?:^|[/\\_\-.])v2(?:$|[/\\_\-.])|s2G2333k/i.test(probe))
            return 'v2';
    }
    if (!voice.sovitsWeights && !voice.gptWeights && fallbackVersion && fallbackVersion !== 'auto')
        return fallbackVersion;
    return undefined;
}
/** 解析白板偏好里的 `voice` 字符串。无法识别时退回自动系统语音。 */
export function parseVoiceChoice(choice) {
    if (!choice)
        return { provider: 'system' };
    if (choice.startsWith('system:')) {
        const name = choice.slice(7);
        return name ? { provider: 'system', name } : { provider: 'system' };
    }
    if (choice.startsWith('sapi:')) {
        const name = choice.slice(5).trim();
        if (name && name.length <= 160 && !/[\r\n]/.test(name))
            return { provider: 'sapi', name };
        return { provider: 'system' };
    }
    if (choice.startsWith('deepseek:')) {
        const id = choice.slice(9);
        const found = CLOUD_VOICES.find((one) => one === id);
        return found ? { provider: 'deepseek', voice: found } : { provider: 'system' };
    }
    if (choice.startsWith('gptsovits:')) {
        const voiceId = choice.slice(10);
        return SAFE_TTS_ID.test(voiceId) ? { provider: 'gptsovits', voiceId } : { provider: 'system' };
    }
    if (choice.startsWith('openai:')) {
        const rest = choice.slice(7);
        const split = rest.indexOf(':');
        if (split > 0) {
            const endpointId = rest.slice(0, split);
            const voiceId = rest.slice(split + 1);
            if (SAFE_TTS_ID.test(endpointId) && SAFE_TTS_ID.test(voiceId)) {
                return { provider: 'openai', endpointId, voiceId };
            }
        }
    }
    return { provider: 'system' };
}
/** 校验 `BoardPrefs.voice` 的合法格式。 */
export const VOICE_PREF_RE = /^(system:.+|sapi:[^\r\n]{1,160}|deepseek:(stella|tide)|gptsovits:[A-Za-z0-9][A-Za-z0-9_-]{0,63}|openai:[A-Za-z0-9][A-Za-z0-9_-]{0,63}:[A-Za-z0-9][A-Za-z0-9_-]{0,63})$/;
//# sourceMappingURL=tts-types.js.map