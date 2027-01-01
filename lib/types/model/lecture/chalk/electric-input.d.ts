/** Positions are stored in m, charges in nC, and the given Coulomb constant in SI.
 * Keep the origin in the list, including when it belongs to a source, not P. */
import type { Chalk, Part, Revise } from './types.js';
export declare function electricText(raw: string): string;
/** Only the constant explicitly introduced so far. Null denotes conflicting or malformed givens. */
export declare function statedCoulomb(raw: string): number | null | undefined;
export declare function electricParts(raw: string): Part[] | undefined;
export declare function electricEdit(s: string, prev?: Chalk): boolean;
export declare function electricChange(raw: string, prev: Chalk): Revise | undefined;
//# sourceMappingURL=electric-input.d.ts.map