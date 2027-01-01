import type { Chalk, Inquiry, Knob, Part, Proposal } from './types.js';
import type { Found } from './math-function-read.js';
export declare const regionExample: (s: string) => boolean;
export declare function regionLesson(q: Inquiry, s: string, fs: Found[], vars: Map<string, number>, knobs: Knob[], bounds: [number, number] | undefined, example: boolean): Proposal | undefined;
export declare const segmented: (p?: Part) => boolean;
export declare function followRegion(q: Inquiry, s: string, prev: Chalk, I: Part | undefined, plots: Part[], bounds?: [number, number]): Proposal | undefined;
//# sourceMappingURL=math-region-plan.d.ts.map