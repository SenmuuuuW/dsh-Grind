/**
 * 这一段里，学习者眼前有没有东西看。字、式子和名词卡不算，画的、摆的、比的、资料上剪下来的都算。
 *
 * 看得出「没有」，看不出「该不该有」，所以只问导师一句，不替它决定：它觉得一句话就明白，原样再送一次就行。
 */
import type { Element } from './check.js';
import { frameOf } from './chalk/graph-run.js';
import type { LessonCard, Segment, SegmentKind, Step } from './types.js';
export declare const SIGHTS: ReadonlySet<string>;
/** 只有锚定到原来那一步、并且确实补了图的答复才能消掉重画入口。旧课仍沿用旧的方式。 */
export declare function needsRedraw(parts: readonly Segment[], part: Segment, index: number): boolean;
/** 学习者手上还有这么久的课没听，这时请导师重写一遍，他不会多等。 */
export declare const CALM_MS = 90000;
type Goal = NonNullable<LessonCard['see']>[number];
type Part = Pick<Segment, 'steps'> & Partial<Pick<Segment, 'dropped' | 'title' | 'kind'>>;
export declare function walkGoal(goal: Pick<Goal, 'at' | 'with'>): goal is Pick<Goal, 'with'> & {
    at: string;
};
/** 动作与备课卡用同一条轨迹。回溯和检查已经访问过的边不计次，暂定距离也不算确定。 */
export declare function traversalFrame({ g, trace }: ReturnType<typeof frameOf>, name: string, ordinal?: number): number | undefined;
/** 有明确目标先按编号和时刻核验。只有同一种工具，不能证明两件不同的事都展示过。 */
export declare function unshown(card: LessonCard | undefined, parts: readonly Part[], isModel: (name: string) => boolean): Goal[];
export interface PartLook {
    readonly kind: SegmentKind;
    readonly steps: readonly Step[];
    readonly last?: boolean | undefined;
    readonly onBoard: ReadonlyMap<string, Element>;
}
/** 有东西看就是 undefined；没有，就告诉导师板上现成的有哪几样。 */
export declare function unseen({ kind, steps, last, onBoard }: PartLook): string | undefined;
export {};
//# sourceMappingURL=seen.d.ts.map