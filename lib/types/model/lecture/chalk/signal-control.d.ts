import { type Build } from './signal-language.js';
export declare const convRe: RegExp;
export declare const loopRe: RegExp;
export declare const sampleRe: RegExp;
export declare function arrays(text: string): {
    streams: {
        id: string;
        v: number[];
    }[];
    unused: string;
};
export declare function sequence(text: string, zh: boolean): Build;
export declare function loop(text: string, zh: boolean): Build;
export declare function samplingBuild(text: string, zh: boolean): Build;
//# sourceMappingURL=signal-control.d.ts.map