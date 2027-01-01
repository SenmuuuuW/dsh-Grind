import type { Pictured } from './figure.js';
import type { AskAction, LectureView, Segment } from '../lecture/types.js';
import type { PlanLesson, Quiz } from './types.js';
export interface Slip extends Pictured {
    /** 是在哪一节里错的。 */
    readonly in: string;
    readonly on: 'board' | 'quiz' | 'words';
    readonly question: string;
    /** 选了什么，或者自己写了什么；null 是「说不准」。 */
    readonly chose: string | null;
    /** 正确的是哪一项。自己写的回答没有。 */
    readonly right?: string | undefined;
    /** 小测里的题：第几份的第几题。每天回顾靠它对上。 */
    readonly quiz?: {
        readonly no: number;
        readonly index: number;
    } | undefined;
}
/** 一个知识点的编号，跨课也认得：`l3:2` 是第 3 节的第 2 个。 */
export declare const pointKey: (lesson: string, point: number) => string;
/** 这个提问问的是哪一节的第几个知识点。没写，而这一段只讲了一个，就是那一个。 */
export declare function aimOf(ask: AskAction, { covers }: Pick<Segment, 'covers'>, lesson: string): {
    readonly lesson: string;
    readonly point: number;
} | undefined;
export type Boards = ReadonlyMap<string, readonly LectureView[]>;
export interface Mend {
    readonly lesson: string;
    readonly part: string;
    readonly telling?: number;
}
export interface PointTries {
    /** 小测里答了多少，答对多少。 */
    readonly asked: number;
    readonly right: number;
    readonly missed: boolean;
    readonly slips: readonly Slip[];
    readonly uncertain: readonly Slip[];
    /** 本轮确实答错的次数、最近一次错后在不同新题上做对的次数。 */
    readonly recent: number;
    readonly since: number;
    /** 最近一次错了以后，专门答疑的回看位置和是否播放到末步。 */
    readonly mend?: Mend | undefined;
    readonly mended: boolean;
}
export declare const OFTEN = 2;
/** 单独累计新题。原题回顾不增加这里的次数。 */
export declare const keepsGoingWrong: ({ slips, recent, since }: Pick<PointTries, "slips" | "since"> & Partial<Pick<PointTries, "recent">>) => boolean;
/** 每个知识点的来历。保留历史，连续做对两道新题后开启下一轮。 */
export declare function pointTries(lessons: readonly PlanLesson[], quizzes: readonly Quiz[], boards: Boards): ReadonlyMap<string, PointTries>;
/** 一次错，写给导师看。 */
export declare const slipLine: ({ in: lesson, on, question, chose, right, ...rest }: Slip) => string;
//# sourceMappingURL=slips.d.ts.map