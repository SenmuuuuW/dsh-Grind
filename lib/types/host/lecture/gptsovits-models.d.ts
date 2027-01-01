import type { GptSovitsMirror, GptSovitsVersion, GptSovitsVoice } from '../../model/tts-types.js';
import { GPTSOVITS_INSTALLABLE } from '../../model/tts-types.js';
import type { DownloadOptions } from './known-download.js';
export interface ModelFile {
    /** 放在安装文件夹里的哪。 */
    readonly path: string;
    readonly size: number;
    readonly sha256: string;
    readonly modelscope?: string;
    readonly huggingface: string;
}
export type InstallableVersion = (typeof GPTSOVITS_INSTALLABLE)[number];
export declare const installable: (version: GptSovitsVersion) => InstallableVersion;
/**
 * 中文认多音字、英文和日文认读音要用的三个压缩包，和解开它们的 Python。
 * 不先装好的话，GPT-SoVITS 念第一句时会自己去下，学习者要干等。
 */
export declare const ARCHIVES: readonly {
    readonly file: ModelFile;
    readonly unpack: string;
}[];
export declare const modelFiles: (version: InstallableVersion) => readonly ModelFile[];
/** 头一次装，光模型要下多少。 */
export declare const modelBytes: (version: InstallableVersion) => number;
export declare function missingFiles(installDir: string, version: InstallableVersion): Promise<ModelFile[]>;
export interface ModelsView {
    readonly version: InstallableVersion;
    readonly missing: number;
}
/** 这个安装文件夹里，每个版本还差多少字节没下。不是平常那种摆法的整合包，看不出来，回空的。 */
export declare function modelsIn(installDir: string): Promise<readonly ModelsView[] | undefined>;
/** 念这个声音还差哪个版本的基础模型。自己带权重的 v2Pro、v2ProPlus 不用底子，只有 v4、v5turbo 要叠在上面。 */
export declare function lackedBy(voice: GptSovitsVoice, version: GptSovitsVersion, models: readonly ModelsView[] | undefined): InstallableVersion | undefined;
/** 没带权重的声音用哪两份，从安装文件夹算起。 */
export declare const baseWeights: (version: InstallableVersion) => {
    readonly gpt: string;
    readonly sovits: string;
};
export declare function urlsOf(file: ModelFile, mirror: GptSovitsMirror): string[];
/** 逐个下，已经有的跳过。`onProgress` 收到 0～1。 */
export declare function downloadModels(installDir: string, files: readonly ModelFile[], mirror: GptSovitsMirror, options: Omit<DownloadOptions, 'onBytes'> & {
    readonly onProgress?: (part: number, file: ModelFile) => void;
}): Promise<void>;
//# sourceMappingURL=gptsovits-models.d.ts.map