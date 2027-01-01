import type { Part } from './types.js';
import { type Build } from './signal-language.js';
export declare const spiRe: RegExp;
export declare const uartRe: RegExp;
export declare const modRe: RegExp;
export declare function rateInfo(s: string): {
    rate: number | undefined;
    text: string;
};
export declare function spiParts(bits: string, mode: number, hz?: number, lsb?: boolean): Part[];
export declare function spiMode(text: string): {
    mode?: number | undefined;
    unused: string;
};
export declare function spiBuild(text: string, zh: boolean): Build;
export declare function uartBuild(text: string, zh: boolean): Build;
export declare function modulation(text: string, zh: boolean): Build;
//# sourceMappingURL=signal-frame.d.ts.map