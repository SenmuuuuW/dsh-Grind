import type { Change, Chalk, Part, Revise } from './types.js';
import type { Result } from './chance-model.js';
import { type Mass } from './chance-mass.js';
import type { Operation } from './chance-shape.js';
export type Patch = Omit<Revise, 'type' | 'target'>;
export declare const valueOf: (part: Part, k: string, col?: number) => Mass;
export declare function resolved(s: Chalk): Chalk;
export declare function patchScene(raw: Chalk, changes: Change[]): {
    scene: Chalk;
    patch: Patch;
};
export declare function select(a: Result, op: Operation, target: string, given?: string, neg?: boolean, negGiven?: boolean): Change;
export declare function swap(a: Result): Change;
export declare function prior(a: Result, s: Chalk, id: string, q: Mass, balance?: string): Change[];
export declare function single(part: Part, field: string, q: Mass, col?: number): Change;
export declare function rates(part: Part, col: number, q: Mass, balance?: number): Change;
export declare function membership(a: Result, id: string, index: number, enabled?: boolean): Change;
export declare function replaceProbability(s: Chalk, a: Result, id: string, q: Mass, peer?: string): Change[];
//# sourceMappingURL=chance-change.d.ts.map