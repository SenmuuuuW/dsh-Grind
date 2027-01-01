import type { Part } from './types.js';
export declare const cells = 256;
export interface Revolved {
    from: number;
    to: number;
    /** 沿轴走到 x，外半径和内半径。 */
    radii: (x: number) => [number, number];
    /** 主曲线带正负号的高度，画曲线用。 */
    curves: ((x: number) => number)[];
    /** 等分点上半径的平方。光线求交每个像素要查几十次。 */
    outer: Float64Array;
    inner: Float64Array;
    hollow: boolean;
    max: number;
}
export declare const formulas: (p: Part) => string[];
export declare function revolved(p: Part): Revolved;
/** 体积除以 π。 */
export declare const turnedVolume: (s: Revolved) => number;
/** 过轴的截面：上下两半一样。 */
export declare const axialArea: (s: Revolved) => number;
//# sourceMappingURL=solid-revolve.d.ts.map