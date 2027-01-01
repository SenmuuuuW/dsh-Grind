/** Shared path for the tutor's missing picture, a local what-if, and a self-contained lesson.
 * Validate every step before showing any of it. There is no code execution or access to the network.
 */
import { type Snapshot } from './state.js';
import { type Match } from './rank.js';
import type { Chalk, Draft, Inquiry, Proposal } from './types.js';
export declare const originalOnly: RegExp;
export declare function suggest(match: Match, q: Inquiry, allowed?: (step: Draft['do']) => boolean): Proposal | undefined;
export declare function planQuestion(q: Inquiry): Proposal;
export type Changed = {
    ok: true;
    state: Extract<Snapshot, {
        ok: true;
    }>;
    words: string;
} | {
    ok: false;
    why: string;
};
export declare function whatIf(previous: Chalk, text: string, zh: boolean): Changed;
//# sourceMappingURL=prepare.d.ts.map