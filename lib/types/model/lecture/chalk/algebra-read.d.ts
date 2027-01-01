import type { Chalk, Part } from './types.js';
import { type Q } from './algebra-q.js';
import { type Matrix, type Mode } from './algebra-rows.js';
export interface Problem {
    original: Matrix;
    names: string[];
    n: number;
    system: boolean;
    mode: Mode;
    ask: 'cell' | 'rank';
    rows: Part[];
    ops: Part[];
    setup: Part | undefined;
    trial: Part | undefined;
    values: Q[] | undefined;
    moved: boolean;
}
export declare function vector(scene: Chalk, v: unknown): Q[];
export declare function read(scene: Chalk): Problem;
/** The live board resolves scalar variables. Follow-ups receive the original
 * unresolved diagram so a coefficient edit can retain its shared binding. */
export declare function resolve(scene: Chalk): Chalk;
//# sourceMappingURL=algebra-read.d.ts.map