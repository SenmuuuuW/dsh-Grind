import { type Material } from './kit-types.js';
/** 弧度写成 π 的几分之几，凑不成就写小数。 */
export declare function piText(x: number): string;
/** 中间哪几处的切线和两端的连线一样斜。 */
export declare function meanPoints(f: (x: number) => number, a: number, b: number): number[];
/** 每一组有几个数。左端算在组里，右端算下一组的，最后一组两头都算。 */
export declare function binned(data: readonly number[], from: number, width: number): number[];
export declare const CURVES: readonly Material[];
//# sourceMappingURL=kit-curves.d.ts.map