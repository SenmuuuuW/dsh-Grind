export interface DownloadOptions {
    readonly send?: typeof fetch;
    readonly signal?: AbortSignal;
    /** 这个文件已经下了多少字节。换地方重下时从 0 再来。 */
    readonly onBytes?: (got: number) => void;
}
export declare function downloadKnown(urls: readonly string[], { size, sha256 }: {
    readonly size: number;
    readonly sha256: string;
}, to: string, options?: DownloadOptions): Promise<void>;
//# sourceMappingURL=known-download.d.ts.map