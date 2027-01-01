/** Finite sequences in speech. Keep three distinct numeric roles apart:
 * the origin of each input, sample amplitudes, and the queried output index. */
import type { Chalk, Part, Revise } from './types.js';
import { type Build } from './signal-language.js';
import { type Trace } from './signal-solve.js';
export declare const sequenceTopic: RegExp;
export declare const queryIndex: RegExp;
export declare const sampleGuess: RegExp;
/** Only a proposed value in an explicit comparison can be ignored. Numerical
 * constraints, two different targets and ambiguous offsets remain errors. */
export declare function requestedIndex(input: string, proposed?: (value: number) => void): number | undefined;
export declare function convolution(text: string, zh: boolean): Build;
/** A column belongs to a specific sample, never to every frame of the animation. */
export declare function focusProduct(scene: Chalk, k: number, j: number, output?: string): Revise;
export declare function columnAt(p: Part, n: number): number | undefined;
export declare function pairCue(text: string): boolean;
export declare function spokenProduct(scene: Chalk, p: Part, s: string): Revise;
export declare function describeColumn(t: Trace, p: Part, k: number, zh: boolean): string;
export declare function explainSample(t: Trace, p: Part, zh: boolean, discussed?: number): string;
//# sourceMappingURL=signal-samples.d.ts.map