import type { Chalk, Study } from './types.js';
import { type Lesson } from './algebra-solve.js';
export declare const column: (l: Lesson, j: number, zh: boolean) => string;
export declare function outcome(l: Lesson, zh: boolean): string;
export declare function explain(l: Lesson, zh: boolean): string;
export declare function quizLabel(l: Lesson, zh: boolean): string | undefined;
export declare function study(scene: Chalk, zh: boolean): Study;
//# sourceMappingURL=algebra-teach.d.ts.map