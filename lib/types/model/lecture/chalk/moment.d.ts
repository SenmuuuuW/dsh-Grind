import type { Chalk } from './types.js';
/** 从头放到尾一共几秒。没有钟就没有。 */
export declare function spanOf(scene: Chalk): number | undefined;
/** 能停在两帧中间的图。 */
export declare const timed: (scene: Pick<Chalk, "domain">) => boolean;
/** 导师写的数落在第几帧。超过末尾就停在末尾。 */
export declare function frameAt(scene: Chalk, value: number, end: number): number;
/** 进度条旁边那几个字。 */
export declare function clockText(scene: Chalk, at: number, end: number): string;
//# sourceMappingURL=moment.d.ts.map