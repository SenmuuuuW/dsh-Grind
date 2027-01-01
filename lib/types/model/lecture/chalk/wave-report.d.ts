import type { Chalk, Study } from './types.js';
import type { Field, Source } from './wave-field.js';
import { type Frame, type Sample } from './wave-solve.js';
export declare function pointName(field: Field, zh: boolean): string;
export declare function component(source: Source, field: Field, zh: boolean): string;
export declare function movement(n: Field, r: Sample, zh: boolean): string;
/** At one point a sum of equal-frequency signals is harmonic at that same frequency. */
export declare function extremaOfMotion(s: Frame, zh: boolean): {
    speed: string;
    acceleration: string;
} | undefined;
export declare function forecast(s: Frame, zh: boolean): string;
export declare function cause(s: Frame, zh: boolean): string;
export declare function describe(s: Frame, zh: boolean): string;
export declare function study(scene: Chalk, zh: boolean): Study;
//# sourceMappingURL=wave-report.d.ts.map