import { type Cursor, type Segment } from './types.js';
/** 画面按举手帧回溯，播放顺序仍然由 anchor 决定。新答复只能引用生成它以前就存在的段。 */
export declare function boardThrough(segments: readonly Segment[], cursor: Cursor | undefined, before?: number): Segment[];
//# sourceMappingURL=board-through.d.ts.map