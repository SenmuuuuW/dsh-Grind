import type { FileHandle } from 'node:fs/promises';
export type PackProblem = 'broken-pack' | 'no-reference' | 'no-line' | 'pack-too-big' | 'unsafe-weights';
export declare class PackError extends Error {
    readonly code: PackProblem;
    constructor(code: PackProblem, message: string);
}
export interface PackEntry {
    readonly name: string;
    readonly packed: number;
    readonly size: number;
    readonly deflated: boolean;
    readonly at: number;
}
/** 压缩包末尾那张目录：里面有哪些文件，各在哪。 */
export declare function entriesOf(file: FileHandle): Promise<PackEntry[]>;
/** 逐条念一遍，回里面用到了哪些 Python 的东西。念不懂的直接报错。 */
export declare function globalsOf(pickle: Buffer): string[];
/** 看一份权重能不能放心交给 GPT-SoVITS。能，就回它是哪一版的（写在开头两个字节里，老的没写）。 */
export declare function checkWeights(path: string): Promise<{
    readonly version?: string | undefined;
    readonly globals: readonly string[];
}>;
/** 参考录音里说的是什么，多半就写在文件名里，前面可能还有「【默认】」这样的标记。只有编号、没有话的，回空的。 */
export declare function lineIn(fileName: string): string;
export interface UnpackedVoice {
    readonly gptWeights?: string | undefined;
    readonly sovitsWeights?: string | undefined;
    readonly refAudio: string;
    readonly refName: string;
    readonly promptText: string;
    readonly version?: string | undefined;
}
/** 只取用得上的几份：两份权重、一段参考录音。文件名自己起，不照包里写的放，免得放到别处去。 */
export declare function unpackVoice(zip: string, dir: string): Promise<UnpackedVoice>;
//# sourceMappingURL=voice-pack.d.ts.map