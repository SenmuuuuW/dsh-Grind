/** Compare two actual networks with stable component names. A temporal
 * change of topology is different from a mixed series/parallel network. */
import type { Chalk, Draft, Inquiry, Proposal, Revise } from './types.js';
import { type Given } from './circuit-values.js';
export declare function changeOf(text: string): {
    fromParallel: boolean;
} | undefined;
export declare function reconnected(q: Inquiry, t: string, g: Given[]): Proposal | undefined;
/** Apply the second wiring only at a verbal change, never from an unrelated mention of a branch. */
export declare function reconnectAt(s: Chalk, line: string, pending: readonly Draft[] | undefined): Revise | undefined;
//# sourceMappingURL=circuit-change.d.ts.map