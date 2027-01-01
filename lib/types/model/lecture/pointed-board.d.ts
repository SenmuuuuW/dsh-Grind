/** Resolve a circle to the exact drawing it belongs to, including a
 * companion figure on the same beat. Never borrow an unplayed ID. */
import type { Circled, Segment } from './types.js';
export declare function pointedBoard(prior: readonly Segment[], spot: Circled | undefined): string | undefined;
//# sourceMappingURL=pointed-board.d.ts.map