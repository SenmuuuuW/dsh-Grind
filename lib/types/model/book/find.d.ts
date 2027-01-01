/**
 * 在一页书上找一句话写在哪，和反过来：圈住的是哪几个字。
 * 宿主端用它查「导师要圈的话书上有没有」，界面用它描圈，用的是同一份规则，所以查得到的一定圈得上。
 */
import type { BookPage, PageLine } from './types.js';
export interface Spot {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
}
/** 一页上的一个字：第几行、那一行的第几个、在哪。 */
export interface PageChar extends Spot {
    readonly line: number;
    readonly at: number;
    readonly ch: string;
}
/** 估一个字有多宽：汉字算一份，字母、数字和半角标点算半份。 */
export declare const wide: (ch: string) => number;
export declare function charsOf({ y, h, runs }: PageLine, line: number): PageChar[];
/** 隔多宽算另一格：占页宽的几分之几，比两个词中间的空白宽。 */
export declare const COLUMN_GAP = 0.012;
/** 同一行挨着的几个字，合成一个框。隔着列缝的各自圈。 */
export declare function boxesFrom(chars: readonly PageChar[]): Spot[];
/** 这句话在这一页上是哪几个字。找不到就是 null。 */
export declare function findChars({ lines }: Pick<BookPage, 'lines'>, snippet: string): PageChar[] | null;
/** 这句话在这一页上的几个框，跨行就有好几个。没有这句话是 null；有，可是不知道印在哪，就是空的。 */
export declare function findOnPage(page: Pick<BookPage, 'lines'>, snippet: string): Spot[] | null;
/** 这一页的字都不知道印在哪：上白板时摆整页，不滑、不圈。 */
export declare const adrift: ({ lines }: Pick<BookPage, "lines">) => boolean;
/** 圈住的几个字的编号：`p3:0-5` 是第 3 行的第 0 到第 5 个字，都从 0 数起。 */
export declare function spotsFrom(chars: readonly PageChar[]): string[];
/** 圈的这一块是哪张图、哪张表：标题就挨在它上面或者下面，也可能一起圈进来了。 */
export declare function captionOf({ lines }: Pick<BookPage, 'lines'>, area: Spot): string | undefined;
/** 说的是一张图的标题：图多半在它上面。 */
export declare const overFigure: (snippet: string) => boolean;
/** 只抄了标题的后半截，也是在说那张图：看它印在哪一行上。 */
export declare function onFigure(page: Pick<BookPage, 'lines'>, snippet: string): boolean;
/** 一行的字。中间隔着一段空白的（表格的两格、公式和它的编号）空开，免得几个数粘成一个。 */
export declare const lineText: ({ runs }: Pick<PageLine, "runs">) => string;
/** 一页的字，一行一行的。 */
export declare const pageText: ({ lines }: Pick<BookPage, "lines">) => string;
//# sourceMappingURL=find.d.ts.map