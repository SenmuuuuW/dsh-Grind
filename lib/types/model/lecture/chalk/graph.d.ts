/** Reusable graph construction, linked adjacency views and a clock shared with traversal. */
import type { Chalk, Engine, Inquiry } from './types.js';
/** Accept an incomplete correct subgraph. Only reject a provably foreign vertex,
 * impossible orientation, extra edge, inconsistent cost or explicitly conflicting start. */
export declare function conflict(question: Inquiry, actual: Chalk): string | undefined;
export declare const engine: Engine;
//# sourceMappingURL=graph.d.ts.map