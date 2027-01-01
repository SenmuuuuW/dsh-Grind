/** 哪些图能上课堂，哪些不要。只看文字、授权和文件头，不联网；图里到底画了什么，由导师看过再挑。 */
import type { Picture } from '../../model/lecture/types.js';
/** 能给导师挑的一张。`shows` 是那篇文章里给它写的图注，比文件自己的说明更切题。 */
export interface Found extends Omit<Picture, 'src'> {
    readonly pick: string;
    readonly about: string;
    readonly url: string;
}
/** 能自由转发的授权。 */
export declare const FREE: RegExp;
/** 只留东西的名字。全去掉了就用原来的。 */
export declare const nameOf: (query: string) => string;
/** 标题和说明里有没有提到要找的东西。 */
export declare function mentions(text: string, name: string): boolean;
/** 越切题越大。说到要让学习者看见的那一点更要紧：讲这件事的词条里，图注常常不再提它的名字。 */
export declare const fitOf: (text: string, query: string, see: string) => number;
export declare const unfit: (text: string) => boolean;
export declare const isStock: (link: string) => boolean;
/** 说明里带着网页标签，去掉以后收成一行短的。 */
export declare const plain: (value: unknown, max: number) => string;
export type ImageType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp';
/** 看文件开头认格式，不信对方说的。只认这四种，都不会带程序。 */
export declare function typeOf(bytes: Buffer): ImageType | null;
/** 从文件头里读宽和高。读不出来就不要这张。 */
export declare function sizeOf(bytes: Buffer): {
    readonly width: number;
    readonly height: number;
} | undefined;
//# sourceMappingURL=pictures-fit.d.ts.map