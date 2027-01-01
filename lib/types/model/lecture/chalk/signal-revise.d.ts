import type { Chalk, Inquiry, Proposal, Revise } from './types.js';
export declare function preview(s: Chalk, r: Revise): Chalk;
export declare function resolved(s: Chalk): Chalk;
export declare function likelyEdit(q: Inquiry): boolean;
export declare function revise(q: Inquiry): Revise | undefined;
export declare function revised(q: Inquiry): Proposal | undefined;
//# sourceMappingURL=signal-revise.d.ts.map