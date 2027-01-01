import type { GptSovitsConfig, GptSovitsDevice, GptSovitsInstallJobView, GptSovitsMirror, GptSovitsPipMirror, GptSovitsStatus, GptSovitsVersion, GptSovitsView, GptSovitsVoice, OpenAiTtsEndpoint, OpenAiTtsEndpointView, TtsConfig } from '../../model/tts.js';
import type { ModelsView } from './gptsovits-models.js';
export declare const MAX_REF_AUDIO_BYTES: number;
export declare const defaultDataDir: () => string;
/** 根据文件头魔数识别音频格式，避免信任前端扩展名或写入非音频文件。 */
export declare function detectAudioFormat(bytes: Buffer): {
    readonly ext: string;
    readonly mime: string;
} | null;
export declare const isManagedRefAudio: (ref: string) => boolean;
export declare function makeId(prefix: string): string;
export declare class TtsStore {
    #private;
    readonly dir: string;
    constructor(dir?: string);
    get configPath(): string;
    get voicesDir(): string;
    get communityDir(): string;
    get defaultGptSovitsDir(): string;
    open(): Promise<this>;
    /** 文件在外部（比如 DSH 安装会话）改过时自动重新读入。 */
    reload(force?: boolean): Promise<TtsConfig>;
    get config(): TtsConfig;
    effectiveInstallDir(cfg?: GptSovitsConfig): string;
    hasManagedInstallDir(): Promise<boolean>;
    /** 卸载本机托管目录或重置连接配置；只允许删除插件默认托管目录，绝不误删外部目录。 */
    resetGptSovits(options?: {
        readonly deleteFiles?: boolean;
        readonly deleteVoices?: boolean;
    }): Promise<{
        readonly deletedFiles: boolean;
    }>;
    /** 解析参考音频的本机绝对路径；托管文件名绝不允许走出 `voicesDir`。 */
    resolveRefAudio(refAudio: string): string | null;
    saveRefAudio(bytes: Buffer): Promise<{
        readonly refAudio: string;
        readonly mime: string;
    }>;
    readManagedAudio(refAudio: string): Promise<{
        readonly bytes: Buffer;
        readonly mime: string;
    } | null>;
    deleteManagedAudio(refAudio: string): Promise<void>;
    updateGptSovits(patch: {
        readonly [K in keyof Omit<GptSovitsConfig, 'voices'>]?: Omit<GptSovitsConfig, 'voices'>[K] | undefined;
    }): Promise<GptSovitsConfig>;
    upsertGptSovitsVoice(input: Omit<GptSovitsVoice, 'id'> & {
        readonly id?: string | undefined;
    }): Promise<GptSovitsVoice>;
    deleteGptSovitsVoice(id: string): Promise<boolean>;
    upsertOpenAiEndpoint(input: Omit<OpenAiTtsEndpoint, 'id' | 'voices'> & {
        readonly id?: string | undefined;
        readonly voices: readonly (Omit<OpenAiTtsEndpoint['voices'][number], 'id'> & {
            readonly id?: string | undefined;
        })[];
    }): Promise<OpenAiTtsEndpoint>;
    deleteOpenAiEndpoint(id: string): Promise<boolean>;
    toGptSovitsView(status: GptSovitsStatus, install?: GptSovitsInstallJobView, hasManagedFiles?: boolean, models?: readonly ModelsView[]): GptSovitsView;
    toOpenAiViews(): OpenAiTtsEndpointView[];
}
export interface GptSovitsPromptInput {
    readonly mode: 'install' | 'repair';
    readonly locale: 'zh' | 'en';
    readonly configPath: string;
    readonly installDir: string;
    readonly baseUrl: string;
    readonly version: GptSovitsVersion;
    readonly device?: GptSovitsDevice | undefined;
    readonly mirror?: GptSovitsMirror | undefined;
    readonly pipMirror?: GptSovitsPipMirror | undefined;
    readonly repoUrl?: string | undefined;
    readonly repoBranch?: string | undefined;
    readonly command: string;
    readonly lastError?: string | undefined;
    readonly logs?: readonly string[] | undefined;
}
/** 生成交给普通 DSH 会话执行 GPT-SoVITS 安装或排错的结构化任务说明。 */
export declare function buildGptSovitsPrompt(input: GptSovitsPromptInput): string;
//# sourceMappingURL=tts-config.d.ts.map