/**
 * 发一次合成请求，把回来的东西变成声音。每家只说清楚「发什么」，怎么认返回、怎么报错都在这里。
 *
 * - 密钥只发给学习者填的那个地址。声音要再去别的地址下载的，不带密钥。
 * - 有的服务出错也回 200，错误写在 JSON 里，所以没找到声音就当出错，把它说的话带回来。
 */
import type { AudioClip } from '../lecture/speech.js';
export interface Ask {
    readonly text: string;
    readonly voice: string;
    readonly model: string;
    readonly format: 'wav' | 'mp3' | 'opus' | 'aac' | 'flac';
    /** 服务地址，末尾没有斜杠。 */
    readonly base: string;
    readonly key: string;
    /** 这家另外要填的：地区、应用编号、第二把钥匙。 */
    readonly extra: Readonly<Record<string, string>>;
    readonly now: Date;
}
export interface Call {
    readonly url: string;
    readonly method?: 'GET' | 'POST';
    readonly headers?: Readonly<Record<string, string>>;
    readonly body?: string | FormData;
    /** 声音在 JSON 的哪里。不写就自己找。 */
    readonly path?: string;
    /** 回来的是没有文件头的 16 位波形，每秒这么多个点。 */
    readonly pcm?: number;
}
/** 出了什么事。`status` 是 HTTP 的，没连上就没有。`said` 是对方的原话。 */
export declare class VoiceFault extends Error {
    readonly status: number | undefined;
    readonly said: string;
    constructor(status: number | undefined, said: string);
}
export interface Net {
    readonly send: typeof fetch;
    readonly signal: AbortSignal;
    /** 怎么连 WebSocket。测试里换成假的。 */
    readonly dial?: ((url: string) => WebSocket) | undefined;
}
export declare function listen(call: Call, net: Net): Promise<AudioClip>;
/** 太长的切成几段，一段一段合成再接起来。 */
export declare function listenAll(text: string, most: number, one: (part: string) => Promise<AudioClip>): Promise<AudioClip>;
//# sourceMappingURL=run.d.ts.map