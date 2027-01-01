import type { Inquiry, Proposal } from './types.js';
export declare function subject(q: Inquiry): "energy" | "species" | "structure" | undefined;
export declare function score(q: Inquiry): 2 | 0 | 3 | 4;
export declare function plan(q: Inquiry): Proposal | undefined;
//# sourceMappingURL=matter-plan.d.ts.map