import type { Row } from './page.js';
export interface Video {
    readonly title: string;
    readonly url: string;
    readonly rows: readonly Row[]; /** 目录里有几集。单独一个视频是 0。 */
    readonly episodes: number;
}
/** 视频网站。专栏文章（`/read`、`/opus`）是字，照平常的网页读。 */
export declare const isVideoSite: ({ hostname, pathname }: URL) => boolean;
export declare function videoOf(html: string, at: URL): Video | undefined;
//# sourceMappingURL=video.d.ts.map