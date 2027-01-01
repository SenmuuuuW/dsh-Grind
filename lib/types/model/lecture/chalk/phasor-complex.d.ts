export type C = readonly [real: number, imag: number];
export declare const zero: C;
export declare const one: C;
export declare const tau: number;
export declare const root2: number;
export declare const plus: (v: C, w: C) => C;
export declare const minus: (v: C, w: C) => C;
export declare const times: (v: C, w: C) => C;
export declare const scaled: (v: C, k: number) => C;
export declare const neg: (v: C) => C;
export declare const conjugate: (v: C) => C;
export declare const mag: (v: C) => number;
export declare const round: (v: number, digits?: number) => string;
export declare const pair: (zh: boolean) => (a: string, b: string) => string;
export declare function invalid(s: string): never;
export declare const finite: (x: unknown) => x is number;
export declare function same(a: number, b: number, tol?: number): boolean;
export declare function divide(a: C, b: C): C;
export declare function polar(amplitude: number, deg: number): C;
/** Discard only roundoff relative to a subtraction's own scale. */
export declare function tidy(v: C, scale?: number): C;
export declare function arg(v: C): number | undefined;
export declare function instantaneous(v: C, degrees: number): number;
export declare function metric(n: number, unit: string, digits?: number): string;
export declare const phaseName: (angle: number) => string;
export declare function phasor(v: C, unit: string, digits?: number): string;
export declare function rectangular(v: C, unit: string): string;
//# sourceMappingURL=phasor-complex.d.ts.map