import type { Chalk, Part } from './types.js';
export interface Source {
    id: string;
    part: Part;
    amplitude: number;
    hz: number;
    speed: number;
    wavelength: number;
    /** +1 travels toward +x. 0 means only a local observation was supplied. */
    sign: 1 | -1 | 0;
    origin: number;
    phase: number;
    form: 'sin' | 'cos';
    base: number;
}
export interface Probe {
    id: string;
    x: number;
}
export interface Field {
    medium: Part | undefined;
    local: boolean;
    unit: string;
    sources: Source[];
    selected: Source;
    probes: Probe[];
    point: Probe;
    bound: number;
    fastest: number;
    shortest: number;
    from: number;
    to: number;
    start: number;
    duration: number;
    end: number;
    at: number;
}
export declare const limit: {
    readonly hz: readonly [1e-9, 10000000000000];
    readonly wavelength: readonly [1e-12, 10000000000000];
    readonly speed: readonly [1e-12, 1000000000000];
    readonly amplitude: readonly [0, 1000000000];
    readonly phase: readonly [-100000000, 100000000];
    readonly position: readonly [-1000000000000000, 1000000000000000];
    readonly time: readonly [-1000000000000000, 1000000000000000];
};
export declare function timeAt(n: Field, step?: number): number;
export declare function read(scene: Chalk): Field;
//# sourceMappingURL=wave-field.d.ts.map