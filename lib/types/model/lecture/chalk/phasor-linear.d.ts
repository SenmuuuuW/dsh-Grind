import { type C } from './phasor-complex.js';
export declare class Singular extends Error {
}
/**
 * Small complex MNA systems. Keep a separate norm of the original stamps so
 * cancelling susceptances at an ideal resonance cannot be scaled back to 1.
 */
export declare class Matrix {
    readonly size: number;
    private readonly a;
    private readonly norm;
    constructor(size: number);
    stamp(row: number, column: number, x: C): void;
    rhs(row: number, x: C): void;
    solve(): C[];
}
//# sourceMappingURL=phasor-linear.d.ts.map