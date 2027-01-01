import type { Chalk, Inquiry, Part, Proposal } from './types.js';
/** Keep a stated coefficient fixed. The primitive solution is a basis, not the requested answer. */
export declare function fixedPlan(q: Inquiry, p: Chalk): Proposal | undefined;
export declare function sampleFormula(q: Inquiry): Part | undefined;
export declare function inventoryPlan(q: Inquiry, part: Part): Proposal;
//# sourceMappingURL=matter-formula-plan.d.ts.map