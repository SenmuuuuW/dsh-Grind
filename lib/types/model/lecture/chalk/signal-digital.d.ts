import type { Part } from './types.js';
import { type Build } from './signal-language.js';
export declare const flopRe: RegExp;
export declare const pwmRe: RegExp;
export declare const gate: (s: string) => string | undefined;
export declare const outputExpr: RegExp;
export declare function readBits(s: string): {
    tracks: Part[];
    unused: string;
};
export declare function expression(raw: string, out: string, tracks: Part[], example: boolean): Part[];
export declare function logicBuild(text: string, zh: boolean): Build;
export declare function flopBuild(text: string, zh: boolean): Build;
export declare function dutyPair(duty: number): {
    period: number;
    high: number;
};
export declare function pwmBuild(text: string, zh: boolean): Build;
export declare const pulseRe: RegExp;
export declare function pulseBuild(text: string, zh: boolean): Build;
//# sourceMappingURL=signal-digital.d.ts.map