/** Input decimals and fractions are exact. Keep conversions to Number at the rendering boundary. */
export interface Fraction {
    n: bigint;
    d: bigint;
}
export declare const ZERO: Fraction;
export declare const ONE: Fraction;
export declare const add: (a: Fraction, b: Fraction) => Fraction;
export declare const sub: (a: Fraction, b: Fraction) => Fraction;
export declare const mul: (a: Fraction, b: Fraction) => Fraction;
export declare const div: (a: Fraction, b: Fraction) => Fraction;
export declare const plus: (l: Fraction[]) => Fraction;
export declare const eq: (a: Fraction, b: Fraction) => boolean;
export declare function gcd(a: bigint, b: bigint): bigint;
export declare const lcm: (a: bigint, b: bigint) => bigint;
export declare function fail(message: string): never;
export declare const reason: (err: unknown) => string;
export declare function fraction(n: bigint, d?: bigint): Fraction;
export declare function exact(s: string, where?: string): Fraction;
export declare function read(v: unknown, key: string, rate?: boolean): Fraction;
export declare function denominator(row: Fraction[], what: string): bigint;
export declare const integers: (row: Fraction[], d: bigint) => bigint[];
/** Avoid evaluating Infinity/Infinity when repeated multiplication needs thousands of digits. */
export declare function value(x: Fraction): number;
export declare const percent: (x: Fraction) => Fraction;
export declare const probability: (x: Fraction) => Fraction;
export declare function literal(x: Fraction): string | number;
export declare function show(x: Fraction, percentMode?: boolean, digits?: number): string;
export declare function rational(q: Fraction): string;
//# sourceMappingURL=exchange-number.d.ts.map