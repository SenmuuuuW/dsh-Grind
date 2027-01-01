import type { Chalk, Revise } from './types.js';
import { type Q } from './algebra-q.js';
import { type Action, type Op } from './algebra-rows.js';
import { type Lesson } from './algebra-solve.js';
export type Patch = Omit<Revise, 'type' | 'target'>;
export declare function preview(scene: Chalk, p: Patch): Chalk;
export declare function fresh(l: Lesson): (stem: string) => string;
export declare function move(l: Lesson, at: number): Patch;
/** Branch from the frame the learner is actually looking at. Persist only
 * the operations that led there, not the yet-unseen automatic suffix. */
export declare function branch(l: Lesson, op: Op): Patch;
export declare function action(l: Lesson, kind: Action, row: number, from: number, k: unknown): Patch;
export declare function attempt(l: Lesson, values: Q[]): Patch;
export declare function update(l: Lesson, raw: Chalk, i: number, j: number, value: Q): Patch;
//# sourceMappingURL=algebra-edit.d.ts.map