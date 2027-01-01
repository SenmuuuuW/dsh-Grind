/** Durations are exact rational seconds until the shared integer timebase is chosen.
 * Rounding is reserved for labels. In particular 0.1+0.2 and 0.3 are the same event. */
export type Unit = 'ns' | 'µs' | 'ms' | 's' | 'min' | 'h';
export type Ratio = {
    n: bigint;
    d: bigint;
};
export declare const zero: Ratio;
export declare function timeUnit(s: unknown): Unit;
export declare function gcd(a: bigint, b: bigint): bigint;
export declare const maxTick: (a: bigint, b: bigint) => bigint;
export declare const minTick: (a: bigint, b: bigint) => bigint;
export declare const orderTick: (a: bigint, b: bigint) => 1 | 0 | -1;
export declare function ratio(n: bigint, d: bigint): Ratio;
export declare function decimal(value: number): Ratio;
export declare const multiply: (a: Ratio, b: Ratio) => Ratio;
export declare const divide: (a: Ratio, b: Ratio) => Ratio;
export declare const measured: (v: number, u: Unit) => Ratio;
export declare const duration: (bits: number, rate: number) => Ratio;
/** Compute the quotient without first converting very large common denominators to Infinity. */
export declare function numeric(n: bigint, d: bigint): number;
export declare const convert: (n: number, from: Unit, to: Unit) => number;
export declare const textNumber: (x: number, digits?: number) => string;
export declare function clock(units: Unit[], times: Ratio[]): {
    unit: Unit;
    ticks: ({ n, d }: Ratio) => bigint;
    base: (u: Unit) => bigint;
    value: (t: bigint, u?: Unit) => number;
    label: (t: bigint, u?: Unit) => string;
    withUnit: (t: bigint, u?: Unit) => string;
};
export type Clock = ReturnType<typeof clock>;
//# sourceMappingURL=flow-time.d.ts.map