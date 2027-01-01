import type { Chalk, Inquiry } from './types.js';
export declare const noPicture: RegExp;
export declare function topic(s: string): number;
export declare function choose(q: Inquiry): {
    text: string;
    score: number;
} | undefined;
export declare function askedNode(text: string): string | undefined;
export interface Build {
    scene: Chalk;
    implicit: boolean;
    reactance: boolean;
    filter: boolean;
}
export declare function assign(text: string, q: Inquiry): Build;
//# sourceMappingURL=phasor-assign.d.ts.map