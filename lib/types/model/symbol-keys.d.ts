/**
 * 打字框旁边那块符号面板：有哪些符号、点一下插进去什么、光标停在哪。
 *
 * - 插进去的是直接看得懂的字：`α`、`∫`、`x²`、`√(x)`，不用会 LaTeX。导师看得懂，`loose.ts`、`typed.ts` 也认。
 * - `▮` 是空着等人写的地方。插进去的字里，第一个 `▮` 就是光标停的位置。
 */
export type SymbolGroup = 'common' | 'greek' | 'calculus' | 'sets';
export interface SymbolKey {
    /** 按键上写的。`^{…}` 是上标，`_{…}` 是下标。 */
    readonly show: string;
    /** 插进去的字。不写就和 `show` 一样。 */
    readonly put?: string;
    readonly name: readonly [zh: string, en: string];
    /** 打出这个英文名，也能换成它。 */
    readonly names?: string;
}
export declare const SYMBOLS: Readonly<Record<SymbolGroup, readonly SymbolKey[]>>;
export declare function groupsFor(topic: string): readonly SymbolGroup[];
/** 选中了字再点「根号」，字就进到根号里，光标去下一个空着的括号。`caret` 从插进去的第一个字数起。 */
export declare function filled(put: string, chosen?: string): {
    readonly words: string;
    readonly caret: number;
};
/** 括号里写完了去哪：紧跟着还有空括号就进去，没有就跳到这个括号外面。光标后面不是括号的，返回 undefined。 */
export declare function wayOut(text: string, at: number): number | undefined;
/** 光标前面刚打完的是不是一个符号的英文名：`alpha`、`\int`。 */
export declare function namedBefore(text: string, at: number): {
    readonly from: number;
    readonly key: SymbolKey;
} | undefined;
//# sourceMappingURL=symbol-keys.d.ts.map