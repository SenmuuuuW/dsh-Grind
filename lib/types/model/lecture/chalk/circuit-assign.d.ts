import type { Part } from './types.js';
import type { Given } from './circuit-values.js';
import type { Assignment } from './circuit-analog.js';
export declare const passive: RegExp;
export declare const topology: RegExp;
export declare function scoreTopic(text: string): 2 | 1 | 0 | 3 | 4;
export declare function assign(t: string, g: Given[], example: boolean): Assignment;
/** Prefer explicit question labels. Do not turn a known voltage into a second
 * supply or replace a voltmeter by an ammeter merely to obtain an answer. */
export declare function markQuestion(text: string, parts: Part[]): void;
//# sourceMappingURL=circuit-assign.d.ts.map