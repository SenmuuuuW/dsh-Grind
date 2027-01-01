/** A direct question at the start of a *new standalone lesson* can look like
 * an interruption to the tutor. Only the host can disambiguate this case.
 * Never reinterpret anything attached to an existing session or an answer
 * carrying a learner reference. Check again inside the serialized write. */
import type { TeachArgs } from '../../model/lecture/schema.js';
import type { LectureView } from '../../model/lecture/types.js';
export declare function untouchedBoard({ lecture: l, segments }: LectureView): boolean;
export declare function openingAnswer(view: LectureView, args: TeachArgs): boolean;
/** Formulas belong to the final notes (or a board action). Moving them into a
 * preparatory vocabulary list must not prevent a valid classroom drawing. */
export declare function cardWords(raw: unknown): unknown;
//# sourceMappingURL=opening.d.ts.map