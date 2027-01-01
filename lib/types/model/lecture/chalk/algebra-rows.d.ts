import type { Part } from './types.js';
import { type Q } from './algebra-q.js';
export type Matrix = Q[][];
export type Mode = 'auto' | 'echelon' | 'rref' | 'manual';
export type Action = 'swap' | 'scale' | 'add';
export type Phase = 'down' | 'back' | 'manual';
/** Public rows count from 1. Internal indices count from 0. A row reference
 * always means its current position, even after a swap. */
export interface Op {
    kind: Action;
    row: number;
    from: number;
    k: Q;
    col: number;
    phase: Phase;
    id?: string | undefined;
}
export interface Step {
    before: Matrix;
    after: Matrix;
    op: Op;
}
export declare const isOp: (p: Part) => boolean;
export declare function keys(p: Part, fields: string): void;
export declare function index(v: unknown, size: number, key: string): number;
export declare function readOp(p: Part, a: Matrix): Op;
export declare function inverse(op: Op): Op;
export declare function operation(op: Op, id: string): Part;
export declare function apply(a: Matrix, op: Op): Matrix;
export interface Walk {
    steps: Step[];
    echelonAt: number;
    pivots: number[];
    last: Matrix;
}
/** Keep the first usable pivot, so a zeroing operation can be seen right
 * away. This is exact arithmetic, not partial pivoting for floating point.
 * The default system finishes by clearing known terms from bottom to top. */
export declare function walk(a: Matrix, n: number, ops: Part[], mode: Mode): Walk;
export declare function contradiction(row: Q[], n: number): boolean;
//# sourceMappingURL=algebra-rows.d.ts.map