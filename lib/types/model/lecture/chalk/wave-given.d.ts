import type { Part } from './types.js';
export type Numeric = 'amplitude' | 'speed' | 'wavelength' | 'hz' | 'phase' | 'origin';
export interface Datum {
    key: Numeric;
    value: number;
    index?: number | undefined;
    unit?: string | undefined;
}
export interface Given {
    items: Datum[];
    parts: Part[];
    unit: string | undefined;
    names: string[];
    count: number;
    rest: string;
    x?: number;
    t?: number;
    gap?: number;
    probe?: string;
    directions: ('right' | 'left')[];
    forms: ('sin' | 'cos')[];
    opposed: boolean;
    same: boolean;
    standing: boolean;
    beats: boolean;
    interference: boolean;
}
export declare const standingCue: RegExp;
export declare const beatCue: RegExp;
export declare const interferenceCue: RegExp;
export declare function given(raw: string): Given;
export declare function rejectExtra(g: Given): void;
//# sourceMappingURL=wave-given.d.ts.map