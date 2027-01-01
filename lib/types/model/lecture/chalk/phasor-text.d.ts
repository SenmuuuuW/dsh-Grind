import { type Kind } from './phasor-net.js';
export declare function clean(s: string): string;
export declare const number: string;
export declare const equals: string;
export declare const endpoint: string;
export declare const namedTerminals: RegExp;
export declare const portTerminals: RegExp;
export type Terminals = [a: string, b: string];
export type ParsedKind = Extract<Kind, 'resistor' | 'inductor' | 'capacitor' | 'current' | 'source'>;
export interface Literal {
    kind: ParsedKind;
    value: number;
    name?: string | undefined;
    pins?: Terminals | undefined;
    phase?: number | undefined;
    peak?: boolean | undefined;
    wave?: 'sin' | 'cos' | undefined;
    /** XL or XC was supplied in ohms. */
    reactance?: boolean | undefined;
}
export interface Given {
    rest: string;
    items: Literal[];
    hz?: number | undefined;
    time?: number | undefined;
    omega?: number | undefined;
    span?: [number, number] | undefined;
    shift?: number | undefined;
    terminals?: Terminals | undefined;
}
export declare const identifier: (s: string) => string;
export declare function labelOf(kind: ParsedKind): "V" | "L" | "C" | "I" | "R";
export declare const supply: (n: Literal) => boolean;
export declare function valueOf(s: string): number;
export declare function degrees(raw: string, radDefault?: boolean): number;
export declare function scale(u: string): 1 | 1000000000 | 1000000 | 0.000001 | 1e-15 | 1e-12 | 0.001 | 1000 | 1e-9;
export declare function token(k: number): string;
export declare function rejectExtra(s: string): void;
/** Parse a limited numeric grammar. No code or expression evaluator is involved. */
export declare function parse(text: string): Given;
//# sourceMappingURL=phasor-text.d.ts.map