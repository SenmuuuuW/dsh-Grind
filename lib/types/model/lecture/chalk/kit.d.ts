/** 拼图：素材库里的半成品加上导师自己放的零件，拼成一张图。数全由程序算，学习者能拖。 */
import { type Board } from './kit-build.js';
import type { Engine } from './types.js';
/** 读数在图里叫 `m/x1`，导师写 `m.x1`。 */
export declare const readOf: (board: Board, focus: readonly string[] | undefined) => Board["reads"][number] | undefined;
/** 目录要等素材都装好才拼得出来。 */
export declare const engine: Engine;
//# sourceMappingURL=kit.d.ts.map