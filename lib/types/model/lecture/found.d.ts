import type { SceneChange, ScenePart } from './scene.js';
import type { Action } from './types.js';
export interface Value {
    readonly key: string;
    readonly value: string;
    readonly unit: boolean;
}
/** 这一步算出了哪些量：推导的一行、便签的一句，等号左边是一个字母、最后是一个数。 */
export declare function valuesIn(action: Action): Value[];
/** `now`：这一步算出来的。`all`：这一段算出来过的。`here`：图就在这一段里，光写了个字母的箭头也补。 */
export declare function filledIn(parts: readonly ScenePart[], now: readonly Value[], all: readonly Value[], here: boolean): SceneChange[];
//# sourceMappingURL=found.d.ts.map