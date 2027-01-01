import type { Chalk, Inquiry, Proposal, Revise } from './types.js';
export type Update = Omit<Revise, 'type' | 'target'>;
export declare function preview(s: Chalk, r: Update): Chalk;
export declare function resolved(s: Chalk): Chalk;
/** Write the operation order as a separate object, without rewriting any of the component parameters. */
export declare function ordered(s: Chalk, ids: string[], edit?: Update): Update;
export declare function likelyEdit(q: Inquiry): boolean;
export declare function revise(q: Inquiry): Revise | undefined;
export declare function revision(q: Inquiry): Proposal | undefined;
//# sourceMappingURL=quantum-revise.d.ts.map