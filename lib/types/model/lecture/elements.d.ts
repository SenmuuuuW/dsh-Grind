import { type Action, type Segment } from './types.js';
export type Element = Extract<Action, {
    id: string;
}>;
/** 上板的记下来；活模型被动过、主图又长了以后，记的是最新的样子。 */
export declare function noteElement(known: Map<string, Element>, action: Action | undefined): void;
/** 课上现在是什么样。插话的回答里对课上的图做的改动，只留在那份回答里，不算进来，和白板上一样。 */
export declare function elementsOf(segments: readonly (Pick<Segment, 'steps' | 'dropped'> & Partial<Pick<Segment, 'kind'>>)[], alongCursor?: boolean): Map<string, Element>;
export declare const actionsOf: (segments: readonly Pick<Segment, "steps" | "dropped">[]) => Action[];
//# sourceMappingURL=elements.d.ts.map