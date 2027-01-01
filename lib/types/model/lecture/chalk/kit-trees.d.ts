import { type Material, type Say } from './kit-types.js';
interface Node {
    readonly id: string;
    readonly name: string;
    readonly left?: Node | undefined;
    readonly right?: Node | undefined;
}
interface Shot {
    readonly root: Node | undefined;
    readonly hot: readonly string[];
    readonly bad: string | undefined;
    readonly say: (z: Say) => string;
}
/** 一个个插进去。平衡树插完要是歪了，转一次就多一张。 */
export declare function treeRun(keys: readonly number[], how: string): Shot[];
/** 一层层从左到右写的树，空位写 -。 */
export declare function treeOf(level: readonly string[]): Node | undefined;
export declare function walkRun(root: Node | undefined, how: string): Node[];
interface Heap {
    readonly row: readonly number[];
    readonly hot: readonly number[];
    readonly say: (z: Say) => string;
}
/** 堆：一次比较加交换算一步。 */
export declare function heapRun(data: readonly number[], kind: string, how: string, item: number): Heap[];
interface Merge extends Node {
    readonly weight: number;
    readonly step: number;
    readonly left?: Merge | undefined;
    readonly right?: Merge | undefined;
}
/** 每次合上最轻的两堆。一样重的，先来的先合。 */
export declare function huffmanRun(names: readonly string[], weights: readonly number[]): Merge;
export declare const TREES: readonly Material[];
export {};
//# sourceMappingURL=kit-trees.d.ts.map