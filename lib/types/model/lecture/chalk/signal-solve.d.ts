import type { Chalk, Part } from './types.js';
import { type Network } from './signal-network.js';
/** X is a real undecided logic state. It must never silently plot as zero. */
export type Level = number | null;
export interface Trace extends Network {
    wire: Map<string, Level[]>;
    edges: Map<string, number[]>;
    atWire: (id: string, n?: number) => Level;
}
export declare function weight(p: Part, i: number): number;
export interface Product {
    k: number;
    left: number;
    right: number;
    term: number;
}
/** Frame is zero-based, k and n−k are the actual signed sequence indices. */
export declare function products(net: Network, p: Part, frame: number): Product[];
/** Read-only expansion of the finite sum over x. The solver still sums only
 * the intersection via products(). An explicit 0 in h is never padding. */
export declare function columns(net: Network, p: Part, frame?: number): {
    k: number;
    j: number;
    left: number;
    right: number;
    padded: boolean;
    term: number;
}[];
export declare function solve(scene: Chalk): Trace;
//# sourceMappingURL=signal-solve.d.ts.map