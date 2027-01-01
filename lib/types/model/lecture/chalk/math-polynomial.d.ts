/** Low degree, univariate only. Keep decimal coefficients rational so that an
 * even root, a narrow lobe and two identical curves remain distinguishable.
 * None of this internal representation is serialized in a lesson. */
export interface Polynomial {
    n: bigint[];
    d: bigint;
}
type Maybe = Polynomial | undefined;
export declare function scalar(a: number): Maybe;
export declare const indeterminate: Polynomial;
export declare function add(a: Maybe, b: Maybe, sign?: number): Maybe;
export declare function product(a: Maybe, b: Maybe): Maybe;
export declare function quotient(a: Maybe, b: Maybe): Maybe;
export declare function power(a: Maybe, b: Maybe): Maybe;
export declare function transform(a: Maybe, x: number, y: number, sx: number, sy: number): Maybe;
/** Distinct roots sorted in [lo,hi]. Without bounds count all real roots,
 * including those off screen. Never infer a global answer from a sample grid.
 * See https://mathworld.wolfram.com/SturmTheorem.html */
export declare function rootsOf(p: Polynomial, limits?: [number, number]): number[] | undefined;
export declare function integrate(p: Polynomial, from: number, to: number): number;
/** Near a root, large expanded terms can cancel to fewer than a handful
 * of correct digits. Re-evaluate only those samples with the rational form. */
export declare function stableValue(p: Polynomial, x: number): number;
export {};
//# sourceMappingURL=math-polynomial.d.ts.map