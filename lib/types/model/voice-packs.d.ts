/**
 * 能在「社区音色」里下载的声音，只放维护者看过的。名单跟着版本一起发，运行时不另外去拿。
 *
 * - 合集：别人整理好、公开放在魔搭上的。锁在看过的那一版，之后仓库里再换文件，这里也不会跟着变。
 * - 投稿：用「投稿音色」表单交上来的。维护者用 `tools/voices/review.mjs` 核对、试听以后，才加进来。
 */
import type { GptSovitsLang } from './tts-types.js';
export interface VoiceCollection {
    readonly repo: string;
    /** 看过的是哪一版。 */
    readonly revision: string;
    readonly label: string;
    readonly by: string;
    readonly license: string;
    readonly home: string;
}
export interface ReviewedVoice {
    readonly name: string;
    /** 投稿的人想怎么署名。 */
    readonly by: string;
    readonly lang: GptSovitsLang;
    readonly license: string;
    readonly repo: string;
    readonly revision: string;
    readonly path: string;
    readonly size: number;
    readonly sha256: string;
    /** 哪天看过的。 */
    readonly reviewed: string;
}
export declare const VOICE_COLLECTIONS: readonly VoiceCollection[];
export declare const REVIEWED_VOICES: readonly ReviewedVoice[];
export declare const VOICE_FORM_URL = "https://github.com/SenmuuuuW/dsh-Grind/issues/new?template=voice.yml";
//# sourceMappingURL=voice-packs.d.ts.map