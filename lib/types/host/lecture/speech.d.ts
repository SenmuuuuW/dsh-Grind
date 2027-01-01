import type { Context } from '@deepseek-ai/cordis';
import type { WebServerLike } from '../http.js';
import { voicesFrom } from '../voices/index.js';
import { GptSovitsRuntime } from './gptsovits.js';
import type { QueuePriority } from './gptsovits.js';
import { TtsStore } from './tts-config.js';
export { createVoiceHandler } from './voice-http.js';
export type { VoiceHandlerExtras } from './voice-http.js';
export { openAiSpeechUrl } from '../voices/openai.js';
export declare const VOICE_PREFIX = "/diagnostic-tutor/voice";
/** `offline`：根本没连上。`failed`：连上了，对方出了错，或者回来的不是声音。 */
export type SpeechProblem = 'no-account' | 'no-balance' | 'busy' | 'offline' | 'failed' | 'not-configured';
export declare class SpeechError extends Error {
    readonly code: SpeechProblem;
    readonly detail?: string | undefined;
    constructor(code: SpeechProblem, detail?: string);
}
export interface AudioClip {
    readonly audio: Buffer;
    readonly contentType: string;
}
export interface Keys {
    ready(): Promise<boolean>;
    key(): Promise<string | undefined>;
}
/** 只认填好的 API Key。配音用这个：它不收账号登录的令牌，带过去只会回 401。 */
export declare function apiKey(ctx: Context): Keys;
/** 没填 API Key 的，用在 DSH 里登录的账号。语音识别用这个。 */
export declare function hostKeys(ctx: Context): Keys;
/** 一边合成一边返回的 WAV，文件头里的长度是占位的。按实际收到的写回去，播放器才知道有多长。 */
export declare function fixLength(wav: Buffer): Buffer;
export interface SpeechProviders {
    readonly store?: TtsStore | undefined;
    readonly runtime?: GptSovitsRuntime | undefined;
    readonly sapi?: {
        speak(text: string, voice: string): Promise<Buffer>;
    } | undefined;
}
export declare class Speech {
    #private;
    readonly keys: Keys;
    private readonly send;
    private readonly dir;
    private readonly againMs;
    readonly providers: SpeechProviders;
    constructor(keys: Keys, send?: typeof fetch, dir?: string, againMs?: number, providers?: SpeechProviders);
    /** 兼容旧调用：直接用 DeepSeek 音色名合成 WAV。 */
    speak(text: string, voice: string): Promise<Buffer>;
    /** 按多来源音色标识合成音频（支持 `stella`/`tide`、`deepseek:*`、`sapi:*`、`gptsovits:*`、`openai:*:*`）。 */
    speakChoice(text: string, rawVoice: string, options?: {
        readonly locale?: 'zh' | 'en';
        readonly priority?: QueuePriority;
    }): Promise<AudioClip>;
    /** 学习者正在填的那一家有哪些声音。还没存，所以按表单里的来。 */
    voicesOf(service: Parameters<typeof voicesFrom>[0], locale: 'zh' | 'en'): Promise<Awaited<ReturnType<typeof voicesFrom>>>;
}
export declare function registerVoiceHttp(ctx: Context, server: WebServerLike): () => void;
//# sourceMappingURL=speech.d.ts.map