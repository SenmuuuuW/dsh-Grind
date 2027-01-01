import type { LectureView } from './types.js';
/** `pick`：课上的选择题选错了；`wrote`：自己写的答案，导师看了说有错；`told`：自己讲的时候没讲对、没讲清的几个字；`left`：自己讲的时候漏掉的一点。 */
export type PauseKind = 'guess' | 'pick' | 'wrote' | 'circle' | 'ask' | 'told' | 'left';
export interface Pause {
    /** 小测里靠它对上是哪一处：猜偏的是那一步的位置，问过的是回答它的那一段。 */
    readonly id: string;
    readonly kind: PauseKind;
    /** 在白板的哪一步（`段 id:第几步`）。回答还没播过，就还不知道接在哪。 */
    readonly at?: string | undefined;
    /** 图的名字、圈住的东西、问的那句话，或者自己讲的那几个字。 */
    readonly what: string;
    /** 猜偏的：差在哪。选错的：选了什么、正确的是什么。写错的：导师说错在哪。圈着问的：问的那句话。自己讲的：导师说其实是怎样。 */
    readonly said: string;
    /** 停下来时正讲到的那一段的标题。「刚才这里」指的就是它。 */
    readonly during?: string | undefined;
    /** 导师在哪一段回答的。 */
    readonly answer?: {
        readonly id: string;
        readonly title: string;
    } | undefined;
}
export declare function pausesOf({ lecture, segments }: LectureView): Pause[];
//# sourceMappingURL=pauses.d.ts.map