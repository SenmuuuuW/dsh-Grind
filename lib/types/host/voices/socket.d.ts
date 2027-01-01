import type { Net } from './run.js';
/** 收到一条消息以后：这片声音、是不是说完了、是不是出错了、还要接着发什么。 */
export interface Heard {
    readonly sound?: Buffer | undefined;
    readonly done?: boolean | undefined;
    readonly fault?: unknown;
    readonly send?: readonly string[] | undefined;
}
export interface Talk {
    readonly url: string;
    /** 一连上就发的。 */
    readonly first: readonly string[];
    readonly hear: (message: unknown) => Heard;
    /** 有的把声音单独用二进制发。 */
    readonly binary?: boolean | undefined;
}
export declare function talk({ url, first, hear, binary }: Talk, { signal, dial }: Net): Promise<Buffer>;
//# sourceMappingURL=socket.d.ts.map