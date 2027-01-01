import { type Group } from './phasor-group.js';
import type { Chalk, Part } from './types.js';
import { type C } from './phasor-complex.js';
export type Kind = 'source' | 'current' | 'port' | 'resistor' | 'inductor' | 'capacitor' | 'wire' | 'switch' | 'ammeter' | 'voltmeter';
export type Mode = 'wave' | 'sweep' | 'sum' | 'power';
export interface Edge {
    id: string;
    kind: Kind;
    a: string;
    b: string;
    value: number;
    phase: number;
    peak: boolean;
    sine: boolean;
    amplitude: C;
    closed: boolean;
}
export interface Route {
    e: Edge;
    sign: 1 | -1;
}
export interface Setup {
    clock: Part;
    hz: number;
    start: number;
    source: Edge;
    sources: Edge[];
    edges: Edge[];
    nodes: string[];
    high: string;
    tree: Group | undefined;
    reference: string;
    low: string;
    mode: Mode;
    end: number;
    at: number;
    target: Edge;
    path: Route[];
    shape: 'series' | 'parallel' | 'network';
    resonance?: Resonance | undefined;
    cutoff?: number | undefined;
}
export interface Resonance {
    hz: number;
    /** The loss term is the sum of series resistances or parallel conductances. */
    loss: number;
    /** Only defined for a peak in the driven response, not for a notch. */
    band?: [number, number] | undefined;
}
export declare const source: (e: Edge) => boolean;
export declare const open: (e: Edge) => boolean;
export declare const conductor: (e: Edge) => boolean;
export declare const rlc: (e: Edge) => boolean;
export declare const symbol: (k: Kind) => "A" | "V" | "Ω" | "H" | "F";
export declare const frequencyMin = 0.000001, frequencyMax = 1000000000000;
export declare const nodeName: (s: string) => string;
export declare const extremes: Record<string, [number, number]>;
export declare function nominal(e: Edge, zh: boolean): string;
/** Pick one actual path for KVL. The solver still uses every branch, including bridges. */
export declare function route(parts: Edge[], from: string, to: string, via?: Edge): Route[];
/** A closed form is justified only for *pure* series or parallel branches. */
export declare function resonance(shape: Setup['shape'], parts: Edge[], drive: Kind): Resonance | undefined;
export declare function frequency(p: Part): number;
export declare function angleAt(n: Setup, u?: number): number;
export declare function setup(scene: Chalk): Setup;
//# sourceMappingURL=phasor-net.d.ts.map