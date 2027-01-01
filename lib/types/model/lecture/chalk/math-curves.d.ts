import type { Formula } from './math-expression.js';
import type { Region } from './math-regions.js';
import type { Chalk, Part } from './types.js';
export interface Curve extends Formula {
    part: Part;
    lo: number;
    hi: number;
    samples: number[];
    serial: number;
}
export interface Operation {
    part: Part;
    f: Curve;
    g?: Curve | undefined;
    note: string;
    value?: number | undefined;
    label: string;
    region?: Region | undefined;
    roots?: number[] | undefined;
    x?: number | undefined;
    y?: number | undefined;
    slope?: number | undefined;
    second?: number | undefined;
    sum?: number | undefined;
}
export interface Curves {
    plots: Curve[];
    marks: Operation[];
}
export declare const curveKinds: string[];
export declare const seq: (n: number, f: (i: number) => number) => number[];
export declare function checked(value: number, note: string): number;
export declare const between: (x: number, lo: number, hi: number) => boolean;
export declare function cutsBetween(f: Curve, u: number, v: number): boolean;
export declare function ordinate(c: Curve, x: number): number;
export declare function areaValue(f: Curve, g: Curve | undefined, a: number, b: number, unsigned: boolean): number;
export declare function curvesFor(scene: Chalk, zh: boolean): Curves;
//# sourceMappingURL=math-curves.d.ts.map