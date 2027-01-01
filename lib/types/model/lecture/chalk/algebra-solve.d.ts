import type { Chalk } from './types.js';
import { type Q } from './algebra-q.js';
import { type Problem } from './algebra-read.js';
import { type Matrix, type Step, type Walk } from './algebra-rows.js';
export interface Result {
    kind: 'rank' | 'none' | 'unique' | 'infinite';
    rank: number;
    augmented: number;
    pivots: number[];
    free: number[];
    inconsistent: number;
    origin: Q[];
    directions: Q[][];
}
export interface TestRow {
    lhs: Q;
    rhs: Q;
    ok: boolean;
}
export declare function testValues(p: Problem, values: Q[]): TestRow[];
export declare function instantiate(solution: Result, values: Q[]): Q[];
export interface Lesson extends Problem, Walk {
    scene: Chalk;
    at: number;
    end: number;
    now: Matrix;
    step: Step | undefined;
    solution: Result | undefined;
    finished: boolean;
    trialCheck: TestRow[] | undefined;
    prediction: Quiz | undefined;
}
export interface Quiz {
    value: Q;
    col: number;
    row: number;
    step: Step | undefined;
}
export declare function lesson(s: Chalk): Lesson;
export declare function factor(row: Q[], source: Q[], col: number): Q;
//# sourceMappingURL=algebra-solve.d.ts.map