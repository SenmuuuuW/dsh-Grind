import type { Issue } from './check.js';
import type { LessonCard, LessonSheet, Segment, SegmentKind, Step } from './types.js';
export interface TalkInput {
    readonly kind: SegmentKind;
    readonly title: string;
    readonly steps: readonly Step[];
    readonly wonder?: readonly string[] | undefined;
    readonly last?: boolean | undefined;
    readonly card?: LessonCard | undefined;
    /** 首次独立提问被标成了插话，原图与全部内容照常核验，只允许延后交备课卡。 */
    readonly deferCard?: boolean;
    readonly notes?: LessonSheet | undefined;
    /** 讲法（`TeachWay`，或者学习者自己写的话）。没说就当简单上手。 */
    readonly way?: string | undefined;
    /** 学法（`LearnWay`，或者学习者自己写的话）。 */
    readonly learn?: string | undefined;
    /** 这一节课的名字。写在白板顶上，学习者已经看见了。 */
    readonly topic?: string | undefined;
    /** 开课时学习者自己问的那句话。里面有的词，不算新词。 */
    readonly asked?: string | undefined;
    /** 用中文讲的课，关键词都要带英文。 */
    readonly zh?: boolean | undefined;
    /** 排课时说好这一节要讲的几个知识点。不在一门课里就没有。 */
    readonly points?: readonly string[] | undefined;
    /** 这一段标了讲到第几个知识点，从 1 数起。 */
    readonly covers?: readonly number[] | undefined;
    /** 这一节之前已经写好的几段。 */
    readonly before: readonly Segment[];
}
/** 这段字里有没有说到这个词。英文按整个词认；单个汉字太容易撞上别的词，不认。 */
export declare function mentions(text: string, word: string): boolean;
/** 这一节的备课卡。被作废的那段带来的也算，除非后来又交了新的。 */
export declare const cardOf: (segments: readonly Segment[]) => LessonCard | undefined;
/** 备课卡上的新词，哪几个还没说出口。 */
export declare function unsaid(card: LessonCard, segments: readonly Segment[]): string[];
/** `step: 0` 说的是整段。 */
export declare function checkTalk({ deferCard, kind, title, steps, wonder, last, card: sent, notes, way, learn, topic, asked, zh, points, covers, before }: TalkInput): Issue[];
//# sourceMappingURL=talk.d.ts.map