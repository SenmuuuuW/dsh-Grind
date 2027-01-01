import type { CourseView } from '../../model/course/types.js';
import type { Wake, WakeResult } from '../lecture/prompt.js';
import type { LectureStore } from '../lecture/store.js';
import type { CourseStore } from './store.js';
export interface AheadSide {
    readonly store: CourseStore;
    readonly lectures: LectureStore | undefined;
    readonly running: (sessionId: string) => boolean;
    readonly wake: Wake;
}
/** 考试没有白板，不用备；备过的、导师正忙的也不叫。 */
export declare function prepareLesson({ lectures, running, wake }: AheadSide, view: CourseView, id: string | null): Promise<Partial<WakeResult>>;
/** 带着过一遍的课一节接一节：这一节都写好了，趁他在听，把下一节的开头也备上。有小测的课等考完再备，见 `http.ts`。 */
export declare function prepareAfter(side: AheadSide, key: string): Promise<void>;
//# sourceMappingURL=ahead.d.ts.map