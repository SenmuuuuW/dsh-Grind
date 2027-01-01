import type { Action, Step } from './types.js';
/** 每秒约 4.8 个汉字或 15 个字母，句读再停一下。 */
export declare function speechMs(text: string, rate?: number): number;
/** 按句子切开。每句单独朗读：字幕跟着换，暂停后从这一句开头接着讲。 */
export declare function sentencesOf(text: string): string[];
/** 一个动作演多久。写字尽量和这句话一起写完，字多也不会拖。 */
export declare function drawingMs(step: Step, spokenMs: number): number;
export declare function actionMs(action: Action | undefined, spokenMs: number): number;
/** DeepSeek 语音合成的音色：海星是女声，暗潮是男声。 */
export declare const CLOUD_VOICES: readonly ["stella", "tide"];
export type CloudVoice = (typeof CLOUD_VOICES)[number];
//# sourceMappingURL=timing.d.ts.map