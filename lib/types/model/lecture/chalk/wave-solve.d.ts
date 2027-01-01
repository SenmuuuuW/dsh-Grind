import type { Chalk } from './types.js';
import { type Field, type Source } from './wave-field.js';
export interface Contribution {
    source: Source;
    /** In turns. The vector's vertical projection is the displacement. */
    turn: number;
    u: number;
    y: number;
    rate: number;
}
export interface Sample {
    x: number;
    t: number;
    y: number;
    u: number;
    rate: number;
    size: number;
    waves: Contribution[];
}
export interface Pattern {
    kind: 'standing' | 'partial' | 'cancelled' | 'travel' | 'constant' | 'beats' | 'sum';
    /** Stable envelope of opposite equal-frequency components, not the instantaneous displacement. */
    envelope?: {
        high: number;
        low: number;
        peak: number;
        node: number;
        spacing: number;
    } | undefined;
    /** Difference frequency is always well defined for the two supplied positive frequencies. */
    beats?: {
        hz: number;
        period: number;
        high: number;
        low: number;
        slow: boolean;
        delta: number;
        phase: number;
    } | undefined;
}
export interface Frame {
    field: Field;
    reading: Sample;
    pattern: Pattern;
}
export declare function turnAt(w: Source, x: number, t: number): number;
export declare function sample(n: Field, x?: number, t?: number): Sample;
/** Harmonic analysis is only used for exact common frequencies and wavelengths.
 * For directional sums R and L the envelope is |R exp(-ikx) + L exp(+ikx)|.
 * A zero at one instant neither proves a node nor changes these positions. */
export declare function inspect(n: Field): Pattern;
export declare function extrema(from: number, to: number, base: number, spacing: number): number[];
export declare function peaks(n: Field, w: Source, t?: number): number[];
export declare function envelopeAt(pattern: Pattern, t: number): number;
/** Nearest exact maximum or minimum of a beat envelope, preserving the probe's phase. */
export declare function beatNear(pattern: Pattern, t: number, peak: boolean): number;
export declare function solve(scene: Chalk): Frame;
//# sourceMappingURL=wave-solve.d.ts.map