import type { LectureView, RaisedHand, Segment } from '../../model/lecture/types.js';
/** 回头重听不会使听完的段落变回待备课。旧课可能只记了结课时间。 */
export declare function discardable(view: LectureView): readonly Segment[];
/** 他改的是眼前看得见的那张图，还没猜的图不算，改完也画得出来。 */
export declare function fitsBoard(view: LectureView, edit: NonNullable<RaisedHand['edit']>, question: string | undefined): boolean;
//# sourceMappingURL=standing.d.ts.map