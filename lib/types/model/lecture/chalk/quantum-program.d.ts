import type { Chalk, Part } from './types.js';
export type V = [number, number, number];
export declare const X: V, Y: V, Z: V;
export declare const mult: (v: V, k: number) => V;
export declare const sum: (a: V, b: V) => V;
export declare const dot: (a: V, b: V) => number;
export declare const cross: (a: V, b: V) => V;
export declare const length: (v: V) => number;
export declare function normalize(v: V): V;
export declare function trig(deg: number): [cos: number, sin: number];
export declare function direction(p: Part, defaultAxis?: V): V;
export interface Op {
    p: Part;
    axis: V;
    angle: number;
    visibility: number;
    keep: 0 | 1 | -1;
    start: number;
    finish: number;
}
export interface Program {
    type: 'spin' | 'path';
    initial: Part;
    root: V;
    route?: Part | undefined;
    trials?: Part | undefined;
    seed: number;
    count: number;
    ops: Op[];
    at: number;
    end: number;
    stageEnd: number;
}
export declare function compile(scene: Chalk): Program;
//# sourceMappingURL=quantum-program.d.ts.map