import { type Material } from './kit-types.js';
export declare function headRun(start: number, asks: readonly number[], how: string, way: string, size: number): number[];
interface Sent {
    readonly n: number;
    readonly at: number;
    readonly lost: boolean;
    readonly again: boolean;
}
interface Reply {
    readonly n: number;
    readonly at: number;
    readonly drop: boolean;
}
/** 停等是窗口为 1 的回退 N 步。只丢一次，补发的那次都收得到。 */
export declare function arqRun(how: string, count: number, window: number, lost: number, rtt: number, timeout: number): {
    sent: Sent[];
    replies: Reply[];
    done: number;
};
export declare function learnRun(ports: number, frames: readonly string[]): {
    from: string;
    to: string;
    into: number;
    out: number[];
    table: [string, number][];
    known: boolean;
}[];
export declare const MACHINE: readonly Material[];
export {};
//# sourceMappingURL=kit-machine.d.ts.map