import type { Revise } from './chalk/types.js';
import type { LectureView, Segment, Step } from './types.js';
export interface Progress {
    /** 正在讲的那段课，还没开讲就没有。 */
    readonly current: Segment | undefined;
    /** 备好了、还没讲的课。 */
    readonly ahead: readonly Segment[];
    /** 学习者用自己的话答了题、导师还没回应的那段课。选了选项的，程序已经用备好的话回了。 */
    readonly owed: Segment | undefined;
    readonly complete: boolean;
}
export declare function progressOf({ lecture, segments }: LectureView): Progress;
/** 最后一段末尾请他用自己的话答，他还没答，也没跳过。选选项的不算：对错程序当场就判了。 */
export declare function lastWordOpen({ segments }: LectureView): boolean;
export interface LectureSummary {
    /** 讲到第几段、那一段的标题。还没开始听就没有。 */
    readonly at?: {
        readonly part: number;
        readonly title: string;
    };
    /** 至少备好了一段课。 */
    readonly ready: boolean;
    /** 听完过一遍。 */
    readonly finished: boolean;
}
/** 学习者讲到哪了，只摆事实。主页和课程路线都用它。 */
export declare function summarizeLecture(view: LectureView): LectureSummary;
/** 正停在最后一段的最后一步。 */
export declare function atEnd({ lecture: { cursor }, segments }: LectureView): boolean;
/** 学习者讲完一遍，等着导师听。没有就是 undefined。 */
export declare const listenHint: ({ lecture }: LectureView) => string | undefined;
export declare function promised(view: LectureView): Segment | undefined;
/** 学习者正等着的，排在备课和出题前面。没有就是 undefined。 */
export declare function waitingHint(view: LectureView): string | undefined;
/**
 * 手里要有够听这么久的课，导师才停下来。只改这一个数就行。
 * 从 7 节真课的记录里算的：一段能听 33 到 109 秒，多数一分钟左右；接着写下一段要 7 到 73 秒。这里取最慢的两倍。
 */
export declare const AHEAD_MS = 150000;
/** 段子都很短时，也不会一口气备太多：学习者一问，后面的可能要重写。 */
export declare const MOST_AHEAD = 4;
/** 备好的课还能听多久：正在听的这一段剩下的，加上后面备好的。停下来答题、提问的工夫没算，实际只会更久。 */
export declare function listeningMs(view: LectureView): number;
/** 手头总留着够听一阵的课。按能听多久算，不按段数：两段各 10 秒和两段各 2 分钟，能给导师争取的工夫差很多。 */
export declare function nextHint(view: LectureView): string;
/** 备好的快听完了，该叫导师接着准备。给的是现在备到第几段，同一段后面只叫一次；不用叫就是 undefined。 */
export declare function prepAfter(view: LectureView): number | undefined;
/** `段 id:第几步` 指的那一步。段被作废了、没有这一步，就没有。 */
export declare function stepAt({ segments }: LectureView, key: string): Step | undefined;
/** 插话时只能看到讲到的条件。后面备好的 tune 可能已经换了物体、质量和时刻。 */
export declare function playedParts({ lecture, segments }: LectureView, _current: Segment | undefined): Segment[];
/** Recompute the learner's copy from the actual playhead, never from a prepared future section. */
export declare function editSummary(view: LectureView, edit: Revise): string;
/** `next` 由课程给时用课程的：一节课讲完以后该出小测，不是停下。 */
export declare function stateSummary(view: LectureView, next?: string, shortHint?: boolean): string;
//# sourceMappingURL=guide.d.ts.map