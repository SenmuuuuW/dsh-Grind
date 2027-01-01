import type { Chalk, Study } from './types.js';
import { type C } from './phasor-complex.js';
import { type Setup, type Edge } from './phasor-net.js';
import { type Point, type Reading, type Solution } from './phasor-solve.js';
export declare function phaseSentence(r: Reading, zh: boolean): string;
export declare function phaseText(v: C): string;
export declare function side(net: Setup, e: Edge, zh: boolean): string;
export declare function nominalFact(e: Edge, zh: boolean): string;
export declare function ratioName(net: Setup, point: Point, zh: boolean): string | undefined;
export declare function transfer(n: Setup, r: Point, e: Edge, zh: boolean): string | undefined;
export declare function amplitudeText(v: C, i: C): string;
export declare function powerText(r: Reading): string;
export declare function explanation(net: Setup, r: Point, e: Edge, zh: boolean): string;
export declare function predictionValue(net: Setup, r: Point): number | undefined;
export declare function snapshot(s: Solution, zh: boolean): Study;
export declare function study(scene: Chalk, zh: boolean): Study;
//# sourceMappingURL=phasor-report.d.ts.map