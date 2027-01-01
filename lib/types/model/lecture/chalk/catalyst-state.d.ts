import type { Chalk, ChalkDomain, Part } from './types.js';
export declare const domain: ChalkDomain;
export declare const frames = 120;
export declare const times: {
    ms: number;
    s: number;
    min: number;
    h: number;
};
export type Unit = keyof typeof times;
type Order = 'down' | 'same' | 'up';
type Side = 'forward' | 'reverse' | 'both';
export interface Profile {
    left: number;
    right: number;
    peak: number;
    via: number;
    unit?: 'kJ/mol' | 'J/mol' | undefined;
}
export interface Recipe {
    r: Part;
    cat?: Part | undefined;
    mix?: Part | undefined;
    energies?: Part | undefined;
    from: string;
    to: string;
    side: Side;
    order: Order;
    illustrated: boolean;
    profile: Profile;
    kf?: number | undefined;
    kr?: number | undefined;
    K?: number | undefined;
    factor?: number | undefined;
    unit?: Unit | undefined;
    initial?: number | undefined;
    duration?: number | undefined;
    clock?: Unit | undefined;
}
export interface Sample {
    a: number;
    b: number;
    forward: number;
    reverse: number;
}
export interface Instant {
    time: number;
    regular: Sample;
    faster?: Sample | undefined;
}
export interface Scene extends Recipe {
    end: number;
    at: number;
    eq?: number | undefined;
    now?: Instant | undefined;
    final?: Instant | undefined;
    focus: string;
}
export declare function close(a: number, b: number): boolean;
export declare function recipe(scene: Chalk): Recipe;
/** Closed, ideal two-state model, A ⇌ B. Both directions are first order.
 * b' = kf(1−b)−kr b. Multiplying both constants by m leaves the fixed point
 * unchanged. Use expm1 near t=0 and the surviving fraction at large t. */
export declare function instant(s: Recipe, t: number): Instant | undefined;
/** Difference between two points of the original trajectory. Evaluating
 * expm1 on the interval avoids subtracting nearly identical fractions. */
export declare function intervalChange(s: Scene, start: number, stop: number): number;
export declare function solve(scene: Chalk): Scene;
export declare function check(scene: Chalk): string[];
export declare function resolve(scene: Chalk): Chalk;
export {};
//# sourceMappingURL=catalyst-state.d.ts.map