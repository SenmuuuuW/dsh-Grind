/**
 * 拼图用的算式：认得好几个名字，零件的位置、长短和字里的数都能写成式子。
 * 自己逐字符解析，不用 eval。`2x`、`2(x+1)` 这样省掉乘号也认。
 */
export type Env = (name: string) => number | undefined;
export type Formula = (env: Env) => number;
export declare function choose(n: number, k: number): number;
/** 标准正态分布从最左边到 z 的面积。 */
export declare function phi(z: number): number;
export declare const FUNCTION_NAMES: string[];
export declare function formula(source: string): Formula;
/** 字里的 `{式子}` 换成算出来的数，`{式子:2}` 指定小数位。 */
export declare function filled(text: string, value: (source: string) => number, show: (n: number, digits?: number) => string): string;
/** 给人看的数：负号用真负号，去掉多余的零。 */
export declare function shown(n: number, digits?: number): string;
//# sourceMappingURL=kit-expr.d.ts.map