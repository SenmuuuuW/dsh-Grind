import type { Chalk, Part, Study } from './types.js';
export interface Level {
    id: string;
    energy: number;
    g: number;
}
export interface Population extends Level {
    p: number;
    single: number;
    weight: number;
    logP: number;
}
export interface Ensemble {
    temperature: number;
    levels: Population[];
    mean: number;
    variance: number;
    /** In units of k_B. */
    heat: number;
    entropy: number;
    /** Z is sensitive to the zero of energy. The reduced sum is always evaluated from the lowest energy. */
    shift: number;
    reducedZ: number;
    logZ: number;
}
export interface Thermal extends Ensemble {
    kind: 'thermal';
    bath: Part;
    unit: string;
    at: number;
    end: number;
    from: number;
    to: number;
    selected: Population;
    sample: (index: number) => Ensemble;
}
/** Canonical probabilities for a single finite spectrum. No assumption of independent identical particles. */
export declare function equilibrium(levels: Level[], factor: number, T: number): Ensemble;
export declare function thermal(scene: Chalk): Thermal;
export declare function partition(t: Ensemble): string;
export declare function chance(t: Ensemble, l: Population, one?: boolean): string;
export declare function thermalStudy(s: Chalk, t: Thermal, zh: boolean): Study;
//# sourceMappingURL=quantum-thermal.d.ts.map