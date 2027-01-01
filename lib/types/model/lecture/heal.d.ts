/**
 * 公式写坏了，先补好再排。导师少写一个反斜杠、学习者手打漏了括号、从别处粘贴过来，都会坏，不能让人看到代码。
 * 只补看得准的，补的是写法，不改式子的意思；本来就写对的一个字不动。
 */
/** 看到这些命令才当成 LaTeX。`C:\temp`、`\d+` 不是。 */
export declare const COMMANDS: ReadonlySet<string>;
/** 正文里只还原不会是排版用的那几个：换行、行首缩进的制表符留着。 */
export declare const unswallowed: (text: string) => string;
/** 公式里面的换行也可能是 `\neq`、`\nabla` 的头一个字母。 */
export declare const unbroken: (tex: string) => string;
/** 落了单的 `\(`、`\)`、`\[`、`\]`。换行的 `\\[2pt]` 不是。 */
export declare const HALF: RegExp;
/** 从落单的那一头找另一头：多出来的那个括号，就是少了反斜杠的。返回两头的位置，`-1` 或末尾是没找到。 */
export declare function halves(text: string): {
    readonly at: number;
    readonly end: number;
    readonly forward: boolean;
} | undefined;
/** 忘了写花括号的：`V_threshold`、`v_max` 照原样排，只有第一个字母是低的。`x_iy_i`、`k_BT` 本来就只低一个，不动。 */
export declare const WORD_BARE: RegExp;
/** 排出来之前：「R1 ∥ R2」是 R₁ ∥ R₂；`R_{in}`、`V_{CC}` 的下标是词，不是几个量相乘，立着写。只管看，不管念。 */
export declare const named: (tex: string) => string;
export declare function healed(tex: string): string;
/** 差一个字母、或者两个字母调了个儿的命令：`\tims`、`\frac`、`\thaeta`。只有一个对得上才换。 */
export declare function nearest(name: string): string | undefined;
/** 补过还排不出来的，照 KaTeX 说的原因再改一处。没有办法就返回 undefined。 */
export declare function retried(tex: string, problem: string): string | undefined;
//# sourceMappingURL=heal.d.ts.map