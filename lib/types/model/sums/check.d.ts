import type { Expr } from './read.js';
/** 这些地方的 = 或 + 不是普通算术。 */
export declare const OTHER_RULES: RegExp;
export declare const MATH: RegExp;
export declare function sameNumber(left: Expr, right: Expr, about: boolean, exact: boolean): boolean;
export declare function envs(letters: Iterable<string>): ReadonlyMap<string, number>[];
export declare const numberText: (value: number) => string;
/** 一条算式里算错的地方。`chain`：接着上一行往下算的，第一个等号也当一路算下来的看。 */
export declare function wrongSums(tex: string, chain?: boolean, exact?: boolean): string[];
export declare function wrongIn(text: string, exact?: boolean): string[];
/** 解析以唯一的纯数字计算收尾，选项又是同一单位的明确量值时，才能可靠对照答案。
 * 有换单位、多步中间量、条件比较等歧义时不猜。 */
export declare function wrongResult(options: readonly string[], key: string, why: string, question?: string): string[];
/** 推导：每一行自己核对；以等号开头的一行接着上一行的最后一项算。 */
export declare function wrongLines(lines: readonly {
    readonly tex: string;
    readonly why?: string | undefined;
}[]): string[];
/** 选项是个式子，回应里说「相加得到……」却和这个式子对不上：错在回应自己，不是选项。 */
export declare function wrongReply(option: string, reply: string, question?: string): string[];
//# sourceMappingURL=check.d.ts.map