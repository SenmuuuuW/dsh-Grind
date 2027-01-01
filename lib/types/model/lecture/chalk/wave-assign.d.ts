import type { Chalk, Inquiry } from './types.js';
import { type Given } from './wave-given.js';
import { type Frame } from './wave-solve.js';
export declare function unused(taken: string[], stem: string): string;
export declare function nameSource(taken: string[]): string;
export interface Assignment {
    scene: Chalk;
    frame: Frame;
    g: Given;
    assumptions: string[];
}
export declare function build(q: Inquiry, text: string): Assignment;
export declare function title(s: Frame, zh: boolean): string;
//# sourceMappingURL=wave-assign.d.ts.map