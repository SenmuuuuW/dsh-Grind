/**
 * 各家把声音送回来的样子都不一样：直接是文件、JSON 里夹着 base64 或十六进制、只给一个下载地址、没有文件头的原始波形。
 * 这里把它们都变成播放器放得了的一段声音。
 */
import type { AudioClip } from '../lecture/speech.js';
/** 看开头几个字节认出是哪种声音。 */
export declare function soundType(bytes: Buffer): string | undefined;
/** 光有波形没有文件头的，补一个 WAV 头。都是 16 位单声道。 */
export declare function withHeader(pcm: Buffer, rate: number): Buffer;
/** 长的分几次合成，接成一段。MP3 首尾相接就能放，WAV 要把几段波形并到一个头底下。 */
export declare function joined(clips: readonly AudioClip[]): AudioClip;
/** 顺着 `data.audio`、`output.audio.0.url` 这样的路往里找。 */
export declare const at: (value: unknown, path: string) => unknown;
/** `sound`：已经是声音了。`link`：还要去这个地址拿。 */
export type Found = {
    readonly sound: Buffer;
} | {
    readonly link: string;
};
/** 一串字是不是声音：下载地址、十六进制、base64。`raw` 是说里面没有文件头，认不出也收。 */
export declare function decoded(text: string, raw?: boolean): Found | undefined;
/** 不知道声音放在 JSON 的哪里时，自己翻一遍。名字像声音的地址优先，图片、文档的地址不要。 */
export declare function findSound(value: unknown): Found | undefined;
/** 出错时对方怎么说的，挑一句最像人话的。 */
export declare function reasonIn(value: unknown, depth?: number): string | undefined;
/** 服务一次收不了这么长的，按句子切开。`most` 是一次最多几个字。 */
export declare function pieces(text: string, most: number): string[];
//# sourceMappingURL=sound.d.ts.map