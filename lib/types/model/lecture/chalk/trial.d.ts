import type { Chalk, Revise } from './types.js';
/** Transfer a copy of the changed conditions, never the client-computed answer or executable code.
 * A reordered suffix is re-added in order because it may determine tie breaking in a graph. */
export declare function trialEdit(before: Chalk, after: Chalk): Revise | undefined;
//# sourceMappingURL=trial.d.ts.map