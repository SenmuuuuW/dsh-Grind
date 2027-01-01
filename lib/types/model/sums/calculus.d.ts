/** 右边比左边差这么多倍，是换了单位，不是算错。 */
export declare const switched: (a: number, b: number) => boolean;
export declare function wrongUnits(tex: string): string[];
/** 一段里写的几条式子。同一个字母只下过一次定义，才拿它的导数去比。 */
export declare function wrongCalculus(formulas: readonly string[]): string[];
/** 上一行只有一个未知数，这一行就写出它等于几：代回去要成立。 */
export declare function wrongRoots(lines: readonly {
    readonly tex: string;
    readonly why?: string | undefined;
}[]): string[];
/** 一段话里写了 $ 的式子。 */
export declare const mathIn: (text: string) => string[];
//# sourceMappingURL=calculus.d.ts.map