/**
 * 把一个网页拆成一行行字、几个小标题和里面的链接。只要字，不跑网页里的脚本。
 *
 * - 课程网站的日程多半是一张表：一行一讲，格子用「 | 」隔开，导师看得出哪天讲什么、读什么。
 * - 导航栏、页脚的字不要，里面的链接要留着：「日程」「作业」常常只在导航栏里。
 */
export interface Row {
    readonly text: string; /** 小标题，1 最大。 */
    readonly level?: 1 | 2 | 3 | undefined;
}
export interface Link {
    readonly text: string;
    readonly href: string;
}
export interface Page {
    readonly title: string;
    readonly rows: Row[];
    readonly links: Link[];
}
/** 别处拿来的一小段字：`&amp;` 换回来，多的空白去掉。 */
export declare const wordsOf: (text: string) => string;
export declare const sizeOf: (rows: readonly Row[]) => number;
/** 少于这么多字，就当没读到东西：多半靠脚本才显示，或者只有一张图。 */
export declare const THIN = 400;
/** 去掉导航以后几乎不剩什么，说明这个网站把正文也写在导航里，那就全要。 */
export declare function pageOf(html: string): Page;
/** DeepSeek 抓回来的正文是 Markdown，也可能就是一段段字。 */
export declare function plainPage(text: string, title: string): Page;
//# sourceMappingURL=page.d.ts.map