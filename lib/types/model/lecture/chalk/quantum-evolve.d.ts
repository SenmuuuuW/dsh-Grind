import type { Chalk } from './types.js';
import { type Op, type Program, type V } from './quantum-program.js';
export type Sign = 1 | -1;
export interface Step {
    op: Op;
    before: V | null;
    after: V | null;
    reach: number;
    surviving: number;
    plus: number | null;
    progress: number;
}
export interface Tally {
    total: number;
    lost: number;
    up: number;
    down: number;
    outcomes: (Sign | 0)[];
    lastPath: (Sign | 0)[];
}
export interface Run extends Program {
    kind: 'sequence';
    steps: Step[];
    state: V | null;
    last: Step | undefined;
    survival: number;
    tally: Tally;
}
/** Active rotation of a Bloch vector, with the radius (purity) unchanged. */
export declare function rotate(v: V, axis: V, angle: number): V;
export declare function transform(v: V, op: Op, progress?: number): V;
/** P(+) = Tr[ρ(1+n·σ)/2]. Resolve roundoff only at parallel and antiparallel pure-state poles. */
export declare function chance(v: V, axis?: V): number;
export declare function propagate(v: V | null, survival: number, op: Op, progress?: number): Step;
export declare function runProgram(program: Program): Run;
export declare function sequence(s: Chalk): Run;
/** Inspect a phase shifter in situ while retaining every later component. */
export declare function fringe(run: Run, partId: string, degrees: number): number | null;
export declare function recombine(step: Step): {
    withoutPhase: number;
    crossTerm: number;
    prob: number;
} | undefined;
//# sourceMappingURL=quantum-evolve.d.ts.map