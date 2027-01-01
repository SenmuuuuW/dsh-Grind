import type { Edge } from './phasor-net.js';
export type Group = {
    kind: 'one';
    a: string;
    b: string;
    e: Edge;
} | {
    kind: 'series' | 'parallel';
    a: string;
    b: string;
    children: Group[];
};
/**
 * Reduce only actual parallel pairs or unbranched internal nodes. A bridge is
 * allowed to remain irreducible. Both the sketch and solver use this same tree.
 */
export declare function reduce(edges: Edge[], a: string, b: string): Group | undefined;
//# sourceMappingURL=phasor-group.d.ts.map