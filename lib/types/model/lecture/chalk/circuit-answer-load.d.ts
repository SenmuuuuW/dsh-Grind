/** An ordinary question can replace one parallel load. Never change the board
 * while asking, or infer a new resistor from a distractor or learner reply. */
import { type AskAction, type Segment } from '../types.js';
import type { Chalk, Revise } from './types.js';
/** Eligibility for concealment is intentionally broader than safe replay. */
export declare function loadQuestion(scene: Chalk, q: string): boolean;
export declare function loadAnswer(scene: Chalk, resolved: Chalk, ask: AskAction, reply: string): Chalk | undefined;
/** Match the answered picture when a hand refers to this exact instant.
 * The instructor's lesson and later segments keep their original conditions. */
export declare function loadAtAnswer(played: readonly Segment[], answer: Segment): Revise | undefined;
//# sourceMappingURL=circuit-answer-load.d.ts.map