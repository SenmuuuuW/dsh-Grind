import { type C } from './phasor-complex.js';
import { type Setup, type Edge } from './phasor-net.js';
import { type Point } from './phasor-solve.js';
interface Term {
    e: Edge;
    sign: 1 | -1;
    v: C;
    start: C;
    end: C;
}
export interface Balance {
    kind: 'KVL' | 'KCL';
    along: string[];
    unit: 'V' | 'A';
    terms: Term[];
    result: C;
    rhs: Edge;
}
export declare function balance(net: Setup, state: Point, selected: Edge, prefer?: 'KCL' | 'KVL'): Balance;
export interface Dot {
    hz: number;
    value: number | undefined;
}
export type Span = readonly [number, number];
export type Quantity = 'V' | 'A' | 'Ω';
export interface Sweep {
    points: Dot[];
    span: Span;
    quantity: Quantity;
    anchor: number | undefined;
    /** Where an exact pole or a high-Q peak can be proved from a series/parallel reduction. */
    marks: number[];
}
export declare function range(net: Setup): Span;
export declare const fraction: (span: Span, f: number) => number;
export declare function frequencyAt(span: Span, fraction: number): number;
export declare function sweepKind(net: Setup, selected: Edge): Quantity;
export declare function valueAt(net: Setup, hz: number, selected: Edge, quantity: Quantity): number | undefined;
/** Log-frequency samples include *actual* excitation, resonance and available half-power marks.
 * Unknown intervening extrema are not labelled as analytic. */
export declare function sweep(net: Setup, selected: Edge, span?: Span): Sweep;
/** Positive direction as drawn on the selected *element*. Sources display delivered quantities. */
export declare function oriented(net: Setup, e: Edge, i: C): C;
export {};
//# sourceMappingURL=phasor-trace.d.ts.map