import type { Change, Chalk, Revise } from './types.js';
import { type Setup } from './exchange-input.js';
import { type Fraction } from './exchange-number.js';
export type Patch = Omit<Revise, 'target' | 'type'>;
export declare function resolve(scene: Chalk): Chalk;
export declare function revise(scene: Chalk, patch: Patch): {
    op: Revise;
    next: Chalk;
};
export declare const update: (id: string, fields: Omit<Change, "id">) => Patch;
export declare function transfer(a: Setup, i: number, j: number, rate: Fraction): Patch;
export declare function remove(a: Setup, i: number, j: number): Patch;
export declare function reverse(a: Setup, i: number, j: number): Patch;
export declare function initialPatch(a: Setup, index: number, amount: Fraction, partner?: number): Patch;
export declare function vectorPatch(a: Setup, values: Fraction[]): Patch;
export declare function pointPatch(a: Setup, id: string): Patch;
//# sourceMappingURL=exchange-change.d.ts.map