/** Clauses that give routes and clauses that ask where to go have opposite
 * meanings. Keep them separate so "shortest way from X to Y" cannot add X→Y. */
import type { ParsedGraph } from './graph-ask.js';
export declare const timedGoal: RegExp;
/** Arrows describe messages, reactions and assignments too. Such statements
 * are not itineraries, even when the lesson mentions a round trip or timing. */
export declare const processFlow: RegExp;
/** Require positive evidence of a network. One mention of a journey, e.g.
 * "从 0 到 1", is insufficient to hijack a math lesson. */
export declare function routeTopic(s: string): boolean;
export declare const goTo: (s: string) => string;
export declare const reachQuestion: (s: string) => boolean;
/** Do not let an unrecognised Han label silently fall back to vertex 0.
 * Require labels to end at a real boundary (e.g. 西门 is not 西门2). */
export declare function badRouteEnds(s: string, names: string[], prior?: boolean): boolean;
/** A path with the fewest hops does not answer a travel-time question, and
 * no amount of elaborating a fare table will tell us which route is fastest. */
export declare function routeCostIssue(query: string, weighted: boolean, unit: string | undefined, zh: boolean): string | undefined;
export declare const asksOnly: (raw: string) => boolean;
export declare function routeQuery(s: string): string;
/** Reserved for natural routes. Formula/tuple/adjacency inputs stay on their
 * previous exact grammar, even if the last sentence mentions a destination. */
export declare function readRoutes(raw: string): ParsedGraph | undefined;
//# sourceMappingURL=graph-routes.d.ts.map