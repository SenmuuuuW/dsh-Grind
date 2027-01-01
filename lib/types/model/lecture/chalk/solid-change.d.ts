import type { Chalk, Inquiry, Revise } from './types.js';
/** Only for checking a proposal before it leaves this engine. Actual revisions
 * and variable binding are owned by the shared board. */
export declare function resolved(scene: Chalk): Chalk;
export declare function preview(old: Chalk, a: Revise): Chalk;
export declare function nextId(old: Chalk, stem: string): string;
export declare function change(q: Inquiry): Revise | undefined;
//# sourceMappingURL=solid-change.d.ts.map