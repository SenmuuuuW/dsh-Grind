export declare function plainMath(text: string): string;
export interface Piece {
    readonly text: string;
    readonly shift: -1 | 0 | 1;
}
/** 把 `V_(CC)+x^(a)` 拆成一段段：平的、放低的、抬高的。小字里面再有上下标，就都写成一样小。 */
export declare function piecesOf(label: string): Piece[];
/** 小字占的地方少，量宽度时按画出来的样子算。 */
export declare const SMALL = 0.72;
/** 折行时不能从中间断开的一块：上下标跟着前面的字走。 */
export declare const UNBROKEN: RegExp;
/** 说明文字折行的一块：在上面的基础上，数和它的单位也不拆开。 */
export declare const CHUNK: RegExp;
//# sourceMappingURL=labels.d.ts.map