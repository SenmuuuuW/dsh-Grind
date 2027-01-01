import { type Material } from './kit-types.js';
interface Round {
    readonly t: number;
    readonly w: number;
    readonly thresh: number;
    readonly phase: 'slow' | 'avoid';
    readonly lost: boolean;
}
/** 一轮一轮的窗口。`loss`：窗口涨到这么大时出事，0 就是一直顺利。 */
export declare function windowRun(start: number, thresh: number, loss: number, how: string, rounds: number, first: number): Round[];
export declare const addressOf: (ip: string) => number;
export declare const dotted: (n: number) => string;
interface Block {
    readonly who: number;
    readonly from: number;
    readonly size: number;
    readonly prefix: number;
}
/** 从大到小分，每一块都是放得下的最小的 2 的幂。 */
export declare function splitRun(base: number, prefix: number, hosts: readonly number[]): {
    blocks: Block[];
    over: boolean;
};
/** 每条指令的每一段在第几拍。前一条没离开一段，后一条就进不来。 */
export declare function pipeRun(stages: number, count: number, stalls: readonly number[], waits?: (i: number) => number): number[][];
/** 单精度的三段。 */
export declare function floatOf(x: number): {
    sign: number;
    stored: number;
    fraction: string;
    hex: string;
    kept: number;
    bits: string;
};
export declare const WIRES: readonly Material[];
export {};
//# sourceMappingURL=kit-wires.d.ts.map