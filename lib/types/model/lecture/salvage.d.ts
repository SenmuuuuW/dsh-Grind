/** 导师连着几次改不对时的退路。 */
import { type CheckInput } from './check.js';
import type { Step } from './types.js';
export interface Salvaged {
    steps: Step[];
    /** 送来的第几步（从 1 数起）去掉了动作。 */
    dropped: number[];
    /** 留下来的第几步（从 0 数起）少了画面，界面上要照实说。 */
    lost: number[];
}
/**
 * 模型连着几次改不对时的退路：去掉画不出来的动作，不靠画面也听得懂的话照讲。
 * 指着那样东西说的话一起换掉，后面接着指的也是，直到板上又有了新的动静。
 */
export declare function salvage(input: CheckInput): Salvaged;
//# sourceMappingURL=salvage.d.ts.map