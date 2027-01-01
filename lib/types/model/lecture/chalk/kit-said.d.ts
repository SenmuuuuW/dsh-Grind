/**
 * 图上算出来的数，讲到了才露：没人说过、也不是题目给的，先写成「?」。
 *
 * 这样导师一上来就能把图摆好，又不会把后面要算的答案先摆出来。说没说过由程序比对：念的话、板书、推导、表格里出现了这个数就算。
 */
import { type Step } from '../types.js';
import type { Beat } from '../order.js';
import type { Chalk } from './types.js';
import { type Read } from './kit-build.js';
/** 这一步说出来、写出来的字。`answered`：题已经答了，对的那一项也算说过。 */
export declare const spokenIn: (step: Step, answered?: boolean) => string;
/** 一段话里的数，分数、根号、百分数、科学记数法都算成小数。不分正负。 */
export declare function numbersSaid(text: string): number[];
/** 哪几个读数还没人说过。`before`：图摆上以前说的；`since`：从摆上那一步起说的。 */
export declare function unsaidReads(reads: readonly Read[], scene: Chalk, before: string, since: string): string[];
/** 图上这会儿写着的字，一处一条。 */
export declare function drawnWords(scene: Chalk): string[];
/** 这几步里没人说到、图上又看得见的数叫什么名字。给导师看。 */
export declare function standing(scene: Chalk, zh: boolean, said: string): string[];
/** 放到 `active` 这一步时，这张图上还有哪几个读数不该露。点名看某个数、先猜过的、整节讲完了，都不盖。 */
export declare function coveredReads(beats: readonly Beat[], beat: number, active: number, scene: Chalk, zh: boolean): string[];
//# sourceMappingURL=kit-said.d.ts.map