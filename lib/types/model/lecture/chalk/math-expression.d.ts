import * as polynomial from './math-polynomial.js';
export type Fn = (x: number) => number;
export type Poly = [number, number, number];
export interface Expression {
    fn: Fn;
    tex: string;
    poly?: Poly | undefined;
    coefficients?: polynomial.Polynomial | undefined;
}
export interface Formula extends Expression {
    params: string[];
    cuts: Fn[];
}
export declare const mathText: (s: string) => string;
export declare function numberStr(n: number, digits?: number): string;
export declare const texNum: (n: number) => string;
export declare function field(n: unknown, name: string, limit?: number): number;
export declare const polySum: (a?: Poly, b?: Poly, sign?: number) => Poly | undefined;
export declare function formula(source: string, vars?: Map<string, number>): Formula;
export declare const constants: (s: string) => number | undefined;
//# sourceMappingURL=math-expression.d.ts.map