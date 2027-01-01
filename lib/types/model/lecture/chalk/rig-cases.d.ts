import type { Chalk, Inquiry } from './types.js';
import { type Measure } from './rig-words.js';
export declare const asksArm: RegExp;
export declare const asksSum: RegExp;
export declare const asksReaction: RegExp;
export declare const asksBalance: RegExp;
export declare const fixed: RegExp;
export declare const nominal: RegExp;
export declare const qdist: RegExp;
export declare const qcable: RegExp;
export declare const qspring: RegExp;
export declare function readAbout(s: string, a: string, b: string, other?: string[]): string | undefined;
export declare function given(q: Inquiry, s: string): Chalk;
export declare function vectors(q: Inquiry, s: string, all: Measure[]): Chalk | undefined;
export declare function lever(q: Inquiry, s: string, all: Measure[], lengths: Measure[], forces: Measure[]): Chalk | undefined;
export declare function spring(q: Inquiry, s: string, all: Measure[], lengths: Measure[], intensities: Measure[]): Chalk | undefined;
//# sourceMappingURL=rig-cases.d.ts.map