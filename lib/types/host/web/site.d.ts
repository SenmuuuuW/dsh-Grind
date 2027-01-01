import type { Link, Row } from './page.js';
export type SiteTrouble = 'web-link' | 'web-pdf' | 'web-closed' | 'web-thin' | 'web-video';
export declare class SiteError extends Error {
    readonly code: SiteTrouble;
    constructor(code: SiteTrouble);
}
export interface Part {
    readonly title: string;
    readonly url: string;
    readonly rows: readonly Row[];
}
/** `by`：字是从哪来的。`deepseek` 是花了他的钱读的。 */
export interface Site {
    readonly title: string;
    readonly url: string;
    readonly by: 'direct' | 'deepseek';
    readonly parts: readonly Part[];
}
export type Reader = (url: string, options: {
    readonly signal: AbortSignal;
}) => Promise<{
    readonly url: string;
    readonly text: string;
}>;
export declare function linkOf(raw: string): URL | undefined;
/** 接着读哪几页：大纲在前，讲义和作业在后。 */
export declare function nextPages(links: readonly Link[], home: URL, most?: number): {
    readonly title: string;
    readonly url: string;
}[];
export declare function readSite(link: URL, outer: AbortSignal, { read, spare }?: {
    readonly read?: Reader; /** 搜索时一起带回来的正文。 */
    readonly spare?: {
        readonly title: string;
        readonly text: string;
    } | undefined;
}): Promise<Site>;
//# sourceMappingURL=site.d.ts.map