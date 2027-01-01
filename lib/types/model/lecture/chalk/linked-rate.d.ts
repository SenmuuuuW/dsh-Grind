import type { Inquiry, Chalk, Proposal, Reading } from './types.js';
import { type Pair } from './linked-panels.js';
export declare function score(q: Inquiry): 0 | 7;
export declare function rate(pair: Pair, zh: boolean): Reading | undefined;
export declare function plan(q: Inquiry): Proposal | undefined;
export declare function conflict(q: Inquiry, actual: Chalk): string | undefined;
//# sourceMappingURL=linked-rate.d.ts.map