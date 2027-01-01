import type { GptSovitsDevice, GptSovitsVersion, SetupCheckView } from '../../model/tts-types.js';
/** 跑一个小命令，拿它打印的字；没有这个命令、报错、太久，都回空。 */
export type Ask = (cmd: string, args: readonly string[]) => Promise<string | undefined>;
export interface Machine {
    readonly platform: NodeJS.Platform;
    readonly arch: string;
}
export declare const thisMachine: () => Machine;
/** GPT-SoVITS 的依赖要 Python 3.10～3.12。电脑上可能装了好几个，挑一个能用的。 */
export declare function findPython({ platform: os }: Machine, run?: Ask): Promise<readonly [string, ...string[]] | undefined>;
export interface Graphics {
    readonly name: string;
    readonly memoryGb: number;
}
export declare function graphics(run?: Ask): Promise<Graphics | undefined>;
export declare function checkComputer({ version, device, installDir }: {
    readonly version: GptSovitsVersion;
    readonly device: GptSovitsDevice;
    readonly installDir: string;
}, { machine, run }?: {
    readonly machine?: Machine;
    readonly run?: Ask;
}): Promise<SetupCheckView>;
//# sourceMappingURL=gptsovits-check.d.ts.map