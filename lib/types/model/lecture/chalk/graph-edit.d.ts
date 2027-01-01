import type { Chalk, Inquiry, Proposal } from './types.js';
export declare function substitute(scene: Chalk): Chalk;
export declare function edited(q: Inquiry, previous: Chalk): {
    next: Chalk;
    focus: string[];
    label: string;
    inspect?: boolean;
} | string | undefined;
export declare function changePlan(q: Inquiry, previous: Chalk): Proposal | undefined;
//# sourceMappingURL=graph-edit.d.ts.map