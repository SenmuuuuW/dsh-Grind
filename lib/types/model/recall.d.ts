/**
 * 今日回顾：小测里答过的题，隔几天再问一次。
 *
 * - 答对了，下次隔得更久；答错了，明天再来。五轮都答对就不再问了。
 * - 排在哪天只看真实的作答。不估计记住了多少，也不催。
 */
import { z } from 'zod';
import type { Pictured } from './course/figure.js';
import type { Picked } from './course/picks.js';
import type { Quiz } from './course/types.js';
/** 每一轮之后隔几天。 */
export declare const GAPS: readonly [1, 3, 7, 14, 30];
/** 一次最多给界面几题。界面自己再分轮。 */
export declare const CARDS_MAX = 200;
/** 回顾里答过的题记一条。没有记录的，按小测那次作答来排。 */
export declare const RecallSchema: z.ZodObject<{
    v: z.ZodLiteral<1>;
    id: z.ZodString;
    sessionId: z.ZodString;
    step: z.ZodNumber;
    due: z.ZodNullable<z.ZodString>;
    right: z.ZodBoolean;
}, z.core.$strip>;
export type RecallRecord = z.infer<typeof RecallSchema>;
export interface Turn {
    readonly step: number;
    readonly due: string | null;
    readonly right: boolean;
}
/** 答完这一次，下次是哪天。 */
export declare function turnAfter(step: number, right: boolean, today: string): Turn;
/** 给界面的一题：不带答案。 */
export interface RecallCard extends Pictured {
    readonly id: string;
    readonly sessionId: string;
    readonly lessonId: string;
    readonly topic: string;
    readonly lesson: string;
    readonly question: string;
    readonly options: readonly string[];
    /** 能选好几个。有几个对的不说。 */
    readonly multi?: boolean;
    /** 解析里点着位置说选项，不能再换顺序。 */
    readonly fixed?: boolean;
}
export interface RecallView {
    readonly today: string;
    /** 今天该问的。 */
    readonly cards: readonly RecallCard[];
    /** 从明天起七天，哪门课哪天有几题。对话还在不在只有界面知道，所以分开列。 */
    readonly coming: readonly {
        readonly sessionId: string;
        readonly date: string;
        readonly count: number;
    }[];
}
export interface RecallReply extends Pictured {
    readonly right: Picked;
    readonly why: string;
    readonly correct: boolean;
    readonly due: string | null;
    readonly astray?: boolean;
}
export interface Planned extends Turn {
    readonly id: string;
    readonly quiz: Quiz;
    readonly index: number;
}
export declare const recallId: ({ sessionId, lessonId, no }: Pick<Quiz, "sessionId" | "lessonId" | "no">, index: number) => string;
/** 做完的小测里，每一题下次是哪天。 */
export declare function planRecall(quizzes: readonly Quiz[], recordOf: (id: string) => RecallRecord | undefined): Planned[];
/** 今天该问的：上次答错的先来，其余按等得最久的排。 */
export declare function dueToday(planned: readonly Planned[], today: string): Planned[];
export declare function comingUp(planned: readonly Planned[], today: string): RecallView['coming'];
//# sourceMappingURL=recall.d.ts.map