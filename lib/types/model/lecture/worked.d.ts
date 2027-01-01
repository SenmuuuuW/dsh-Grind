import type { QuizArgs } from '../course/schema.js';
import type { Issue } from './check.js';
import { type LessonSheet, type Step } from './types.js';
/** 键先对应到原选项。只将确定的最终量值和明确的数字选项比较，避免把推导的中间量当作答案。 */
export declare const wrongQuiz: (questions: QuizArgs["questions"]) => string[];
/** 留下原话。只有真正划过的部分不再是最终结论。 */
export declare function wrongWork(steps: readonly Step[], notes?: LessonSheet): Issue[];
//# sourceMappingURL=worked.d.ts.map