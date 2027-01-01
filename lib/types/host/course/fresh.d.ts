import type { CourseView, LessonView } from '../../model/course/types.js';
import type { WakeResult } from '../lecture/prompt.js';
import type { AheadSide } from './ahead.js';
/** 还没人听过（点开了没听的也算），内容又过时了。 */
export declare function isStale({ lectures }: Pick<AheadSide, 'lectures'>, { course: { sessionId } }: CourseView, lesson: LessonView | undefined): lesson is LessonView;
/** 接下来要上的那一节该不该先重写。正问着要不要先补一节的，等他说了再写，免得写两遍。 */
export declare function staleAhead(side: Pick<AheadSide, 'lectures'>, view: CourseView): LessonView | undefined;
/** 开课时才换的，跟在「开始上第几节」后面说。 */
export declare const forget: (view: CourseView, lesson: LessonView) => string;
export declare function freshRoutes(side: AheadSide & {
    readonly reply: (sessionId: string, extra?: Partial<WakeResult>) => Record<string, unknown>;
}): {
    /** 没叫到就还用原来的。 */
    '/freshen': (body: unknown) => Promise<Record<string, unknown>>;
};
//# sourceMappingURL=fresh.d.ts.map