import { type Material } from './kit-types.js';
interface Drop {
    readonly key: number;
    readonly home: number;
    readonly path: readonly number[];
    readonly found: boolean;
}
/** 一个个放进去：从算出来的那一格开始，撞上了就照规矩换下一格。 */
export declare function hashRun(size: number, mod: number, keys: readonly number[], how: string, find: number): {
    drops: Drop[];
    held: (number | undefined)[];
    look: Drop | undefined;
    stuck: number | undefined;
};
/** 走到第 j 次时，框里的页照「谁先被换走」排：先进先出看谁来得早，最久没用看谁上次用得早。 */
export declare function leaving(refs: readonly number[], all: readonly Visit[], j: number, how: string): number[];
interface Visit {
    readonly page: number;
    readonly slots: readonly (number | undefined)[];
    readonly at: number;
    readonly out: number | undefined;
    readonly miss: boolean;
}
/** 每访问一页，页框里变成什么样。 */
export declare function pageRun(refs: readonly number[], frames: number, how: string): Visit[];
interface Grant {
    readonly who: number;
    readonly free: readonly number[];
}
export declare const numbersIn: (text: string) => number[];
/** 按顺序找剩下的够用的那一个，跑完把占着的都还回来。 */
export declare function bankRun(held: readonly (readonly number[])[], need: readonly (readonly number[])[], free: readonly number[]): {
    order: Grant[];
    stuck: number[];
};
interface Turn {
    readonly who: number;
    readonly from: number;
    readonly to: number;
}
/** 谁在什么时候用 CPU。 */
export declare function cpuRun(arrive: readonly number[], burst: readonly number[], how: string, quantum: number): Turn[];
export declare const RUNS: readonly Material[];
export {};
//# sourceMappingURL=kit-runs.d.ts.map