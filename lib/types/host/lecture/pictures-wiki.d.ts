import type { Found } from './pictures-fit.js';
export type PictureTrouble = 'unreachable' | 'busy' | 'off' | 'no-key' | 'no-balance' | 'spent';
export declare class PictureError extends Error {
    readonly code: PictureTrouble;
    constructor(code: PictureTrouble);
}
export declare const ours: (url: string) => boolean;
/** 同一张图小一点的一份，给导师看。原图本来就小的，没有缩小的那份。 */
export declare const glanceOf: (url: string) => string;
export declare class Wiki {
    #private;
    private readonly send;
    private readonly now;
    private readonly wait;
    constructor(send: typeof fetch, now: () => number, wait: (ms: number) => Promise<unknown>);
    search(asked: string, see: string): Promise<Found[]>;
}
//# sourceMappingURL=pictures-wiki.d.ts.map