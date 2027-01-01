import type { Chalk, Inquiry } from './types.js';
import type { Step } from '../types.js';
/** For the tutor only. Keep a concept check in place and answer the actual
 * numerical question after it, rather than jumping straight to the end. */
export declare function rcReminder(q: Inquiry, steps: readonly Step[]): string | undefined;
/** Called with the already visible drawing. No new circuit, changed component,
 * inferred switch action, additional turn or disclosure of a later answer. */
export declare function rcStage(q: Inquiry, steps: readonly Step[], index: number): Step | string | undefined;
/** A post-answer copy can point to a requested instant inside the same
 * viewport. Never shorten the original trace or carry a time into a new loop. */
export declare function requestedOnTrace(scene: Chalk, text: string): import("./types.js").Revise | undefined;
//# sourceMappingURL=circuit-spoken.d.ts.map