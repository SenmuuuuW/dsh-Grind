/** 图上给人看的数。写得尽的照写，写不尽的留三四位，免得满板都是 0.583333。 */
export declare function readable(value: number, exact?: number): number;
/** 导师怕和前面的图重名，给每个元件都加了同一个尾巴（R1b、R2b、V12b）。那是写给程序的，给人看的时候去掉。 */
export declare function tailless(id: string, all: readonly string[]): string;
/** 元件代号照课本写：r1 当 R1，数字和说明排成下标。返回 [字母, 下标]。 */
export declare function symbol(id: string): readonly [string, string];
/** 零件没写名字时，编号像课本上的（R1、AB、q₂）就照用，像代号的（stick、pfpg）不拿出来给人看。 */
export declare const bookish: (id: string) => boolean;
//# sourceMappingURL=readable.d.ts.map