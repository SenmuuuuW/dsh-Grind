import type { GptSovitsDevice, GptSovitsVersion } from '../../model/tts-types.js';
export type ResolvedGptSovitsDevice = 'cuda' | 'mps' | 'cpu';
/** 安装文件夹里常见的几处 Python。 */
export declare function findVenvPython(installDir: string): Promise<string | null>;
/** 将 `auto` 解析为当前环境真正可用的 PyTorch 加速设备（优先实测 venv 里的 torch）。 */
export declare function resolveGptSovitsDevice(requested: GptSovitsDevice, installDir: string, command?: string, platform?: NodeJS.Platform, arch?: string): Promise<ResolvedGptSovitsDevice>;
/** 更新 `tts_infer.yaml` 文本里的 `device` 与 `is_half`（CUDA 开半精度，MPS/CPU 保持 FP32 防音频异常）。 */
export declare function patchInferYamlText(raw: string, device: ResolvedGptSovitsDevice): string;
/** 插件自己装的，文件夹里会放一个这个。别人原来就有的整合包没有，里面的设置不去动。 */
export declare const OWN_MARK = ".dsh-grind";
/** `custom` 那一节只留设备和版本。GPT-SoVITS 会把上一次用的声音写在里面，不清掉的话，下次一开就是上一个声音。 */
export declare function resetCustom(raw: string, device: ResolvedGptSovitsDevice, version: string): string;
/** 启动前把推理设备写进 `GPT_SoVITS/configs/tts_infer.yaml`。插件自己装的，顺便把版本和默认声音摆正。 */
export declare function syncInferYaml(installDir: string, device: ResolvedGptSovitsDevice, version: GptSovitsVersion): Promise<void>;
//# sourceMappingURL=gptsovits-device.d.ts.map