/**
 * GPT-SoVITS 内置安装：学习者看过要求、点了「下载并安装」才开始。拉代码、建独立环境、装依赖、下模型、写回配置。
 * 哪一步没成，日志和报错都留着，可以交给 DSH 会话接着弄。
 */
import { spawn } from 'node:child_process';
import type { GptSovitsInstallJobView, GptSovitsPipMirror } from '../../model/tts-types.js';
import type { Ask, Machine } from './gptsovits-check.js';
import type { InstallableVersion } from './gptsovits-models.js';
import type { TtsStore } from './tts-config.js';
/** 生成 pip / uv pip 的镜像参数（官方源返回空数组）。 */
export declare function pipMirrorArgs(pipMirror: GptSovitsPipMirror): string[];
/**
 * 装 PyTorch 的几种办法，前一种不成换后一种。
 *
 * 版本要写死到 `+cu124` 这一截：只写 torch 的话，镜像站会给最新版，在 Windows 上那是不带显卡加速的。
 * 阿里云那一份只是一页文件列表，要用 `--find-links`。2.9 起读录音要另装 FFmpeg，所以都停在它前面。
 */
export declare function torchAttempts(device: 'cuda' | 'mps' | 'cpu', pipMirror: GptSovitsPipMirror, platform: NodeJS.Platform, gpu?: string): string[][];
export interface InstallerDeps {
    readonly spawnProcess?: typeof spawn;
    readonly machine?: Machine;
    readonly run?: Ask;
    readonly send?: typeof fetch;
}
export declare class GptSovitsInstaller {
    #private;
    constructor(deps?: InstallerDeps);
    view(): GptSovitsInstallJobView;
    /** 从头装。已经装过一半的，接着装。 */
    start(store: TtsStore): GptSovitsInstallJobView;
    /** 已经装好了，只补下某个版本的模型。 */
    addModels(store: TtsStore, version: InstallableVersion): GptSovitsInstallJobView;
    cancel(): GptSovitsInstallJobView;
    /** 停下来，等手上的程序真停了再回，好放心删文件。 */
    reset(): Promise<void>;
}
//# sourceMappingURL=gptsovits-install.d.ts.map