import type { Chalk, Part, Study } from './types.js';
import { type Thermal } from './quantum-thermal.js';
import { type Run } from './quantum-evolve.js';
import { type Op, type V } from './quantum-program.js';
export type Solution = Thermal | Run;
export declare function solve(scene: Chalk): Solution;
export declare const vector: (v: V) => string;
export declare function axisName(p: Part): string;
export declare function seconds(time: number): string;
export declare function component(p: Part, path: boolean, zh: boolean): string;
export declare function detector(op: Op, path: boolean): string;
/** A final detector reports probabilities conditional on reaching it. A preparation without a detector previews the z basis. */
export declare function reading(t: Run): {
    p: number | null;
    label: string;
    reach: number;
};
export declare function study(scene: Chalk, zh: boolean): Study;
//# sourceMappingURL=quantum-solve.d.ts.map