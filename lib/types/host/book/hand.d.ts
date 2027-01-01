import type { ReadBy } from '../../model/book/types.js';
import type { Eyes } from './eyes.js';
import type { Seer } from './seer.js';
/** 一张图最多这么大。界面送来的早就缩小过了，手机原片也装得下。 */
export declare const HAND_BYTES: number;
export declare function readHand(seer: Seer, eyes: Eyes, by: ReadBy, png: Uint8Array, signal: AbortSignal): Promise<string[]>;
/** iPhone 拍的 HEIC 浏览器打不开，用 Mac 自带的转成 JPEG 再给回去。别的电脑上转不了。 */
export declare function openHeic(bytes: Uint8Array): Promise<Buffer | undefined>;
//# sourceMappingURL=hand.d.ts.map