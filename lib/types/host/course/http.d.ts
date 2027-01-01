import type { CourseBook, Span } from '../../model/book/types.js';
import { type CourseExam } from '../../model/book/exam.js';
import type { Wake } from '../lecture/prompt.js';
import type { LectureStore } from '../lecture/store.js';
import { guarded } from '../trust-fence.js';
import type { Search } from '../textbooks/search.js';
import type { CourseStore } from './store.js';
import type { SharedDeps } from './shared.js';
export declare const COURSE_PREFIX = "/diagnostic-tutor/course";
export interface CourseHttpDeps {
    readonly search?: Search;
    /** 学习者给这门课改的名字；他放过的资料。存课、收课时用。 */
    readonly title?: SharedDeps['title'];
    readonly shelf?: SharedDeps['shelf'];
    readonly store: CourseStore;
    readonly lectures: LectureStore | undefined;
    readonly wake: Wake;
    readonly running: (sessionId: string) => boolean;
    /** 学习者答了一题，记进当天的活跃度。 */
    readonly onAnswer?: (count: number) => void;
    /** 把小抄存进工作区，返回存在哪。 */
    readonly save: (sessionId: string, topic: string, locale: 'zh' | 'en', text: string) => Promise<string>;
    /** 用题目给还没有名字的对话起名。 */
    readonly name: (sessionId: string, topic: string) => void;
    /** 照编号找出学习者带来的资料。有一份不见了就是 undefined。 */
    readonly exam?: (ids: readonly string[]) => Promise<CourseExam | undefined>;
    readonly books?: (wanted: readonly {
        readonly id: string;
        readonly picks: readonly Readonly<Span>[];
        readonly article?: true | undefined;
    }[]) => Promise<CourseBook[] | undefined>;
}
export declare function createCourseHandler({ store, lectures, wake, running, onAnswer, save, name, books, exam, search, title, shelf }: CourseHttpDeps): ReturnType<typeof guarded>;
//# sourceMappingURL=http.d.ts.map