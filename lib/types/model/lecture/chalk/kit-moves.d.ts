import { type Material, type Say } from './kit-types.js';
export declare const MOVES: readonly Material[];
interface Ring {
    readonly held: string[];
    readonly front: number;
    readonly rear: number;
    readonly say: (z: Say) => string;
}
export declare function ringRun(size: number, run: readonly string[]): {
    all: Ring[];
    bad: string | undefined;
};
interface Stack {
    readonly i: number;
    readonly stack: number[];
    readonly found: (number | undefined)[];
    readonly popped: number[];
}
export declare function stackRun(data: readonly number[]): Stack[];
export declare function tableRun(a: readonly string[], b: readonly string[], how: string): {
    grid: number[][];
    path: [number, number][];
};
export {};
//# sourceMappingURL=kit-moves.d.ts.map