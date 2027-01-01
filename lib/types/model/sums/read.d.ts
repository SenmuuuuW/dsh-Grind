/**
 * 把一个式子（LaTeX，或者直接打出来的 `3 + 4 × 2`）读成能代数算的样子。
 *
 * 只认加减乘除、乘方、根号、分数、百分号和字母。函数、求和、极限、向量、单位这些一概不认：认不出就说认不出，绝不猜。
 */
export type Env = ReadonlyMap<string, number>;
/** 直接写出来的一个数。`digits`：小数点后几位；`scale`：带百分号是 0.01。 */
export interface Literal {
    readonly value: number;
    readonly digits: number;
    readonly scale: number;
}
export interface Expr {
    readonly at: (env: Env, nudge?: (literal: number) => number) => number;
    readonly letters: ReadonlySet<string>;
    readonly literals: readonly Literal[];
    /** 就写着一个数，没有运算。 */
    readonly lone: Literal | undefined;
    /** 最外面一层是什么运算。 */
    readonly top: '+' | '*' | '/' | '^' | '';
    /** 没有除法、开方和 π：写出来多少就是多少，不会除不尽。 */
    readonly exact: boolean;
}
/** 读不出来就是 undefined。 */
export declare function readExpr(source: string, calls?: boolean): Expr | undefined;
//# sourceMappingURL=read.d.ts.map