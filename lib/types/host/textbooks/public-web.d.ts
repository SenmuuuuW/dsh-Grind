export declare function isPublic(address: string): boolean;
interface Reply {
    status: number;
    data: Buffer;
    location?: string | undefined;
    size?: number | undefined;
    type?: string | undefined; /** 压缩过的，是哪种。 */
    encoding?: string | undefined;
}
export type Load = (url: URL, address: string, pdf: boolean, signal: AbortSignal, most?: number) => Promise<Reply>;
interface Options {
    pdf?: boolean;
    allow?: (url: URL) => boolean;
    signal?: AbortSignal;
    resolve?: (name: string) => Promise<string[]>;
    read?: Load;
}
export declare function probe(link: string, options?: Options): Promise<{
    url: string;
    text: string;
    bytes: number | null;
}>;
/** 照一样的规矩拿一个文件的原样内容，比如一张图。 */
export declare function bytesAt(link: string, options: Omit<Options, 'pdf'> & {
    readonly most: number;
}): Promise<Buffer>;
export {};
//# sourceMappingURL=public-web.d.ts.map