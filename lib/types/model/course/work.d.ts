import type { Pictured } from './figure.js';
import type { Course, CourseView, LessonView } from './types.js';
/** `right`：每一步都对；`wrong`：第 `line` 步不对；`stuck`：写到第 `line` 步停住了；`unread`：第 `line` 步认不出写的是什么。 */
export declare const VERDICTS: readonly ["right", "wrong", "stuck", "unread"];
export type Verdict = (typeof VERDICTS)[number];
export interface WorkReview {
    at: string;
    verdict: Verdict;
    /** 第几行，从 1 数起；0 是一行都没写出来。全对的没有。 */
    line?: number | undefined;
    /** 说给学习者听的。 */
    say: string;
    /** 导师记给自己的：这一步多半是怎么想的，缺什么。 */
    cause?: string | undefined;
    /** 卡住是因为前面缺一块底子，这门课没教过。加不加这一节，由学习者定。 */
    before?: {
        title: string;
        why: string;
    } | undefined;
}
/** 交一次算一次，改了可以再交。 */
export interface WorkTurn {
    at: string;
    lines: string[];
    stuck?: boolean | undefined;
    review?: WorkReview | undefined;
}
export interface Work extends Pictured {
    v: 1;
    sessionId: string;
    lessonId: string;
    createdAt: string;
    question: string;
    turns: WorkTurn[];
    skippedAt?: string | undefined;
    /** 要不要先补那一块底子，学习者说的。 */
    bridge?: 'yes' | 'no' | undefined;
}
export declare const LINES_MAX = 60;
export declare const LINE_MAX = 400;
/** 长期自学和普通复习默认留；想马上搞懂一件事、读论文、赶时间的，默认不留。学习者自己说了算。 */
export declare const wantsWork: (course: Pick<Course, "homework" | "kind" | "basics" | "locale">) => boolean;
/** 这一节后面能不能留题：考试本来就是做题，带着过一遍的有自己的那一道。 */
export declare const takesWork: (course: Parameters<typeof wantsWork>[0], lesson: Pick<LessonView, "kind" | "depth">) => boolean;
export declare const lastTurn: ({ turns }: Work) => WorkTurn | undefined;
/** 交上去了，导师还没看完。 */
export declare const isHandedIn: (work: Work | undefined) => boolean;
/** 停在哪一步，还没自己改对。 */
export declare const troubleIn: (work: Work | undefined) => WorkReview | undefined;
/** 正问着他要不要先补一节。 */
export declare const asksBridge: (work: Work | undefined) => boolean;
/** 一节课的开头：第一段是什么时候写的，有没有人听过。还没写的没有 `at`。 */
export interface Begun {
    readonly at?: string | undefined;
    readonly heard: boolean;
}
/** 每一节从前面哪一节的课后题讲起。`stale`：开头早就备好了，没赶上，要重写。 */
export interface Begins {
    readonly lesson: string;
    readonly line: number;
    readonly stale?: true | undefined;
}
/**
 * 停住的那一步，由后面第一节还来得及的课来讲：还没写的，或者写好了还没人听的。
 * 已经听过的不动，往后顺延。他后来自己改对了，开头却还写着「你停在第几步」的，也要重写。
 */
export declare function beginnings(lessons: readonly Pick<LessonView, 'id' | 'kind' | 'work'>[], begunOf: (id: string) => Begun): Map<string, Begins | {
    readonly stale: true;
}>;
export declare const badSums: (line: string) => string[];
/** 摘要里一节课后面跟着的一小句。 */
export declare function workNote({ work }: Pick<LessonView, 'work'>): string;
/** `next`：要讲的那一节。 */
export declare function workLines({ lessons }: Pick<CourseView, 'lessons'>, next: LessonView | undefined): string[];
/** 有交上来的，先看它。 */
export declare const workHint: ({ lessons }: Pick<CourseView, "lessons">) => string | undefined;
/** 接在「该出小测了」后面。 */
export declare const setHint: (course: Course, lesson: LessonView) => string;
//# sourceMappingURL=work.d.ts.map