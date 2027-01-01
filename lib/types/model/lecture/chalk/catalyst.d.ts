/**
 * A single ideal, closed first-order pair. The time law and qualitative profile
 * share the identity of their endpoints, not a horizontal scale.
 * OpenStax Biology 2e 6.5, Chemistry 2e 12.7, 13.3, 16.4. See also Levitus ch. 4.3.
 */
import type { Chalk, Engine, Inquiry } from './types.js';
/** Compare stated physical quantities rather than their numeric spellings.
 * Partial construction is fine, but a missing time scale cannot be invented. */
export declare function conflict(q: Inquiry, actual: Chalk): string | undefined;
export declare const engine: Engine;
//# sourceMappingURL=catalyst.d.ts.map