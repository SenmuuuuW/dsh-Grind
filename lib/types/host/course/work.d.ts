import type { Pictured } from '../../model/course/figure.js';
import type { WorkArgs } from '../../model/course/schema.js';
import type { Work } from '../../model/course/work.js';
export declare const newWork: (sessionId: string, lessonId: string, question: string, { circuit, figure }?: Pictured) => Work;
export declare function handIn(work: Work, lines: string[], stuck: boolean): Work;
/** 导师看完了。说的是第几步，得真有那一步。 */
export declare function reviewed(work: Work | undefined, { verdict, line, say, cause, before }: Omit<WorkArgs, 'lesson'>): Work;
//# sourceMappingURL=work.d.ts.map