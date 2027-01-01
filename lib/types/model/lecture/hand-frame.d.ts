import type { LectureView } from './types.js';
/** One answer can only inherit one drawing. A learner edit also belongs to one question. */
export declare function handFrameIssue(view: LectureView, replyTo?: readonly string[]): string | undefined;
/** Projection for the tutor only. Keep real playback and the pending queue untouched.
 * Without replyTo follow the same latest hand as the lecture's question/asked fields.
 * playedParts() uses this cursor to truncate the lesson and replay its answer anchors. */
export declare function handFrame(view: LectureView, replyTo?: readonly string[]): LectureView;
//# sourceMappingURL=hand-frame.d.ts.map