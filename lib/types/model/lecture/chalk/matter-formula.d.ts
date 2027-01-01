/** Formula notation only. No reaction database or implicit products. */
export declare const symbols: Set<string>;
export declare const sub: (n: number | string) => string;
export declare const superCharge: (z: number) => string;
export declare const signed: (n: number) => string;
export declare function normalize(source: string): string;
export interface Formula {
    text: string;
    key: string;
    atoms: Map<string, number>;
    charge: number;
    state: string;
}
export declare const countOf: (atoms: Map<string, number>, x: string) => number;
export declare function parseFormula(input: string, formal?: number): Formula;
export declare function hill(atoms: Map<string, number>): string;
export declare function chemicalUnit(raw: string): 1 | 0.001 | undefined;
//# sourceMappingURL=matter-formula.d.ts.map