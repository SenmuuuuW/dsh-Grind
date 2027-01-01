/**
 * 现场造图的说明。
 *
 * 全部图种的写法常驻在讲课规则里，每节课都一样，导师随时能挑一种来画，不靠程序先猜这节课用得上哪种。
 * 随进度变的只有一句：眼前正看着哪块板，这一题大概用得上哪两种。
 */
import { type LectureView, type Step } from '../../model/lecture/types.js';
import { type Element } from '../../model/lecture/elements.js';
import type { ShelfLesson } from '../../model/lecture/shelf.js';
export declare const LIVE_BOARD: string;
/** 正看着的那块板叫什么、怎么接着改；没有就看题目大概用得上哪两种。 */
export declare function boardHint(view: LectureView | undefined, scope: ShelfLesson): string;
/** 这一节用得上哪几样素材、各要填什么。卡上点了名的排最前，其次是他刚问的和选中的那一点。放不下就只报名字。 */
export declare function shelfHint(scope: ShelfLesson, asked: readonly string[], room: number): string;
/** 每一步画完以后，图上算出来的是什么。回给导师，下一段照着说，不用自己再算一遍。 */
export declare function liveFacts(steps: readonly Step[], onBoard: ReadonlyMap<string, Element>): string[];
//# sourceMappingURL=live-board.d.ts.map