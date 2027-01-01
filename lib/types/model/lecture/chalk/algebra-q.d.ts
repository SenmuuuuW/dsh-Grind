/** Exact small rational numbers for row operations. Bigints live only in the
 * derived view. Board actions and save files contain plain numbers or strings. */
export interface Q {
    n: bigint;
    d: bigint;
}
export declare const zero: Q, one: Q;
export declare const add: (a: Q, b: Q) => Q;
export declare const mul: (a: Q, b: Q) => Q;
export declare const div: (a: Q, b: Q) => Q;
export declare const neg: (a: Q) => Q;
export declare const sub: (a: Q, b: Q) => Q;
export declare const abs: (a: Q) => Q;
export declare const eq: (a: Q, b: Q) => boolean;
export declare const nonzero: (q: Q) => boolean;
export declare const repr: (a: Q) => string;
export declare const pretty: (a: Q) => string;
export declare const approx: (a: Q) => number;
export declare const dot: (row: Q[], v: Q[]) => Q;
export declare function tidy(s: string): string;
export declare function num(value: unknown): Q;
//# sourceMappingURL=algebra-q.d.ts.map