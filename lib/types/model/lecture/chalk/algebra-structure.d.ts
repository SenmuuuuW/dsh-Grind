import type { Chalk } from './types.js';
import { type Patch } from './algebra-edit.js';
import { type Lesson } from './algebra-solve.js';
/** Edits to givens intentionally differ from elementary row operations:
 * adding a constraint or removing one can change the solution set. */
export declare function reshape(l: Lesson, old: Chalk, what: 'append' | 'remove' | 'replace', i: number, raw?: string): Patch;
//# sourceMappingURL=algebra-structure.d.ts.map