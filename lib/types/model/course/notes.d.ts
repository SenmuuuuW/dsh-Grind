import type { Pictured } from './figure.js';
import type { Piece } from '../lecture/retell.js';
import type { LectureView, LessonSheet, NoteStyle } from '../lecture/types.js';
import type { FirstStep } from './gauge.js';
import type { CourseView, PauseView } from './types.js';
export interface Slip {
    readonly kind: NoteStyle | 'plain' | 'derive' | 'table';
    /** 和白板同一种写法：`**重点**`、`$公式$`、`- 列表`。 */
    readonly text: string;
    readonly rows?: readonly (readonly string[])[];
    /** 出自白板的哪一段，点一下能回去听。 */
    readonly part: string;
}
/** `options`：解析里拿 A、B、C 指选项时才带上，照出题时的顺序。 */
export interface MissedQuestion extends Pictured {
    readonly question: string;
    readonly answer: string;
    readonly why: string;
    readonly astray?: boolean;
    readonly options?: readonly string[];
}
export interface LessonNotes {
    readonly id: string;
    readonly no: number;
    /** 记的是以前讲的第几遍。就是现在这一遍时不写。 */
    readonly heardIn?: number;
    readonly title: string;
    readonly en?: string;
    readonly unit?: string;
    readonly sheet?: LessonSheet;
    readonly slips: readonly Slip[];
    /** 最近一次自己讲的，一句句切成「讲对的」和「没讲对的」。 */
    readonly own?: readonly (readonly Piece[])[];
    readonly pauses: readonly PauseView[];
    readonly missed: readonly MissedQuestion[];
}
export declare function notesOf(view: CourseView, lectureOf: (lessonId: string) => LectureView | undefined): LessonNotes[];
/** 存成文件用的 Markdown。 */
export declare function notesMarkdown(topic: string, written: readonly LessonNotes[], locale: 'zh' | 'en', date: string, first?: readonly FirstStep[]): string;
//# sourceMappingURL=notes.d.ts.map