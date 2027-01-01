import type { Inquiry, Part, Proposal } from './types.js';
export declare function score(q: Inquiry): 2 | 0 | 3 | 4;
export interface Inputs {
    parts: Part[];
    example?: boolean;
    justSend?: boolean;
}
export declare function inputs(q: Inquiry): Inputs;
export declare function plan(q: Inquiry): Proposal | undefined;
//# sourceMappingURL=flow-plan.d.ts.map