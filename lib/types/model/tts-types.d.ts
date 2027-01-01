/**
 * 多来源 TTS 的纯类型、常量与解析工具（不含 `zod`，供浏览器端与宿主端共用）。
 */
import { CLOUD_VOICES } from './lecture/timing.js';
export declare const TTS_PROVIDERS: readonly ["system", "sapi", "deepseek", "gptsovits", "openai"];
export type TtsProvider = (typeof TTS_PROVIDERS)[number];
export declare const GPTSOVITS_LANGS: readonly ["zh", "en", "ja", "ko", "yue", "auto"];
export type GptSovitsLang = (typeof GPTSOVITS_LANGS)[number];
export declare const GPTSOVITS_VERSIONS: readonly ["v5turbo", "v4", "v2Pro", "v2ProPlus", "v2", "auto"];
export type GptSovitsVersion = (typeof GPTSOVITS_VERSIONS)[number];
/** 插件能帮着装的版本。别的只能连已经装好的。 */
export declare const GPTSOVITS_INSTALLABLE: readonly ["v2Pro", "v2ProPlus", "v4", "v5turbo"];
export declare const GPTSOVITS_DEVICES: readonly ["auto", "cuda", "mps", "cpu"];
export type GptSovitsDevice = (typeof GPTSOVITS_DEVICES)[number];
export declare const GPTSOVITS_MIRRORS: readonly ["modelscope-first", "modelscope-only", "hf-mirror"];
export type GptSovitsMirror = (typeof GPTSOVITS_MIRRORS)[number];
export declare const GPTSOVITS_PIP_MIRRORS: readonly ["aliyun", "tuna", "ustc", "sjtu", "pypi"];
export type GptSovitsPipMirror = (typeof GPTSOVITS_PIP_MIRRORS)[number];
export declare const PIP_MIRROR_URLS: Readonly<Record<GptSovitsPipMirror, string>>;
export declare const OPENAI_FORMATS: readonly ["wav", "mp3", "opus", "aac", "flac"];
export type OpenAiAudioFormat = (typeof OPENAI_FORMATS)[number];
export declare const SAFE_TTS_ID: RegExp;
/** 判断是否为本机或局域网主机（允许明文 HTTP 连本机或家里另一台显卡机）。 */
export declare function isLocalOrLanHost(hostname: string): boolean;
/** 只放行 HTTPS，以及指向本机或局域网的 HTTP，拦住 file:// 或公网明文 HTTP。 */
export declare function isAllowedTtsUrl(raw: string): boolean;
export interface GptSovitsVoice {
    readonly id: string;
    readonly name: string;
    readonly refAudio: string;
    readonly refFileName?: string | undefined;
    readonly promptText: string;
    readonly promptLang: GptSovitsLang;
    readonly textLang: GptSovitsLang;
    readonly gptWeights?: string | undefined;
    readonly sovitsWeights?: string | undefined;
    readonly modelVersion?: GptSovitsVersion | undefined;
    readonly source?: string | undefined;
}
/** 推断音色实际使用的 GPT-SoVITS 模型架构版本（显式配置优先，其次从权重/来源路径自动识别，否则回退底模版本）。 */
export declare function inferVoiceVersion(voice: Pick<GptSovitsVoice, 'modelVersion' | 'gptWeights' | 'sovitsWeights' | 'source'>, fallbackVersion?: GptSovitsVersion): GptSovitsVersion | undefined;
export interface GptSovitsConfig {
    readonly enabled: boolean;
    readonly mode: 'local' | 'remote';
    readonly baseUrl: string;
    readonly installDir: string;
    readonly command: string;
    readonly version: GptSovitsVersion;
    readonly device: GptSovitsDevice;
    readonly mirror: GptSovitsMirror;
    readonly pipMirror: GptSovitsPipMirror;
    readonly repoUrl: string;
    readonly repoBranch: string;
    readonly idleMinutes: number;
    readonly apiKey?: string | undefined;
    readonly voices: readonly GptSovitsVoice[];
}
export interface OpenAiTtsVoice {
    readonly id: string;
    readonly name: string;
    readonly voice: string;
    readonly model?: string | undefined;
}
export interface OpenAiTtsEndpoint {
    readonly id: string;
    /** 哪一家（见 `voices/kinds.ts`）。没写就是「OpenAI 兼容」，以前配好的都是这样。 */
    readonly kind?: string | undefined;
    /** 这一家另外要填的：地区、应用编号这些。 */
    readonly extra?: Readonly<Record<string, string>> | undefined;
    readonly name: string;
    readonly baseUrl: string;
    readonly apiKey?: string | undefined;
    readonly model: string;
    readonly responseFormat: OpenAiAudioFormat;
    readonly voices: readonly OpenAiTtsVoice[];
}
export interface TtsConfig {
    readonly v: 1;
    readonly gptsovits: GptSovitsConfig;
    readonly openai: readonly OpenAiTtsEndpoint[];
}
export type GptSovitsPhase = 'uninstalled' | 'stopped' | 'starting' | 'running' | 'error';
export interface GptSovitsStatus {
    readonly phase: GptSovitsPhase;
    readonly reachable: boolean;
    readonly managed: boolean;
    readonly activeDevice?: 'cuda' | 'mps' | 'cpu' | undefined;
    readonly lastError?: string | undefined;
    readonly logs: readonly string[];
}
export type InstallJobState = 'idle' | 'running' | 'done' | 'failed' | 'cancelled';
export interface GptSovitsInstallJobView {
    readonly state: InstallJobState;
    readonly step: string;
    readonly progress: number;
    readonly error?: string | undefined;
    readonly logs: readonly string[];
}
export interface GptSovitsVoiceView extends GptSovitsVoice {
    readonly managedAudio: boolean;
    /** 还差哪个版本的基础模型，补下了才能念。 */
    readonly lacks?: GptSovitsVersion | undefined;
}
export interface GptSovitsView {
    readonly enabled: boolean;
    readonly mode: 'local' | 'remote';
    readonly baseUrl: string;
    readonly installDir: string;
    readonly defaultInstallDir: string;
    readonly command: string;
    readonly version: GptSovitsVersion;
    readonly device: GptSovitsDevice;
    readonly mirror: GptSovitsMirror;
    readonly pipMirror: GptSovitsPipMirror;
    readonly repoUrl: string;
    readonly repoBranch: string;
    readonly idleMinutes: number;
    readonly hasKey: boolean;
    readonly hasManagedFiles?: boolean | undefined;
    readonly status: GptSovitsStatus;
    readonly install: GptSovitsInstallJobView;
    readonly voices: readonly GptSovitsVoiceView[];
    /** 每个版本的基础模型还差多少字节没下。看不出来的（装在别处的）没有这一项。 */
    readonly models?: readonly {
        readonly version: GptSovitsVersion;
        readonly missing: number;
    }[] | undefined;
}
/** 装之前看这台电脑带不带得动。 */
export interface SetupCheckView {
    readonly system: 'mac' | 'windows' | 'linux';
    readonly chip: string;
    readonly memoryGb: number;
    readonly freeGb?: number | undefined;
    readonly gpu?: string | undefined;
    readonly gpuMemoryGb?: number | undefined;
    readonly device: 'cuda' | 'mps' | 'cpu';
    readonly downloadGb: number;
    readonly diskGb: number;
    readonly missing: readonly ('git' | 'python' | 'compiler')[];
    readonly blocked?: 'disk' | 'intel-mac' | undefined;
}
export interface OpenAiTtsEndpointView {
    readonly id: string;
    readonly kind?: string | undefined;
    readonly extra?: Readonly<Record<string, string>> | undefined;
    readonly name: string;
    readonly baseUrl: string;
    readonly hasKey: boolean;
    readonly model: string;
    readonly responseFormat: OpenAiAudioFormat;
    readonly voices: readonly OpenAiTtsVoice[];
}
export interface TtsStateView {
    /** 兼容旧客户端字段：表示 DeepSeek 语音是否已配置 API Key。 */
    readonly ready: boolean;
    readonly deepseek: {
        readonly ready: boolean;
    };
    readonly gptsovits: GptSovitsView;
    readonly openai: readonly OpenAiTtsEndpointView[];
}
export interface CommunityEntry {
    readonly name: string;
    readonly path: string;
    readonly type: 'tree' | 'blob';
    readonly size: number;
}
export interface CommunityJobView {
    readonly state: InstallJobState;
    readonly repo?: string | undefined;
    readonly item?: string | undefined;
    readonly step: string;
    readonly progress: number;
    readonly code?: string | undefined;
    readonly error?: string | undefined;
    readonly voiceId?: string | undefined;
}
export type ParsedVoiceChoice = {
    readonly provider: 'system';
    readonly name?: string | undefined;
} | {
    readonly provider: 'sapi';
    readonly name: string;
} | {
    readonly provider: 'deepseek';
    readonly voice: (typeof CLOUD_VOICES)[number];
} | {
    readonly provider: 'gptsovits';
    readonly voiceId: string;
} | {
    readonly provider: 'openai';
    readonly endpointId: string;
    readonly voiceId: string;
};
/** 解析白板偏好里的 `voice` 字符串。无法识别时退回自动系统语音。 */
export declare function parseVoiceChoice(choice: string): ParsedVoiceChoice;
/** 校验 `BoardPrefs.voice` 的合法格式。 */
export declare const VOICE_PREF_RE: RegExp;
//# sourceMappingURL=tts-types.d.ts.map