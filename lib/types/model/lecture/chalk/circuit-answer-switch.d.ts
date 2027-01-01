import { type AskAction, type Segment } from '../types.js';
import type { Chalk, Revise } from './types.js';
export declare const questionSplit: (s: string) => boolean;
/** Hide the measured result even if a switch or branch is ambiguous.
 * Ambiguity must never be a reason to reveal the pre-change reading. */
export declare function switchQuestion(scene: Chalk, q: string): boolean;
export declare function switchedAnswer(scene: Chalk, resolved: Chalk, ask: AskAction, reply: string): Chalk | undefined;
/** An instant answer stores speech only. Replay the same local change the
 * learner sees when raising a hand or adjusting the revealed circuit. Never
 * append it to the original question or to later lesson segments. */
export declare function switchAtAnswer(played: readonly Segment[], answer: Segment): Revise | undefined;
//# sourceMappingURL=circuit-answer-switch.d.ts.map