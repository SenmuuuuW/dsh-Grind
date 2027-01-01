import type { Network } from './graph-data.js';
/** A layered layout with a median pass to reduce crossings. The chosen traversal / starting vertex cannot move a node.
 * Place disconnected components too. Keep a usable type size by allowing horizontal scroll. */
export declare function layers(g: Network): number[][];
export declare function seatsOf(g: Network, group?: number[][]): {
    id: string;
    x: number;
    y: number;
}[];
//# sourceMappingURL=graph-place.d.ts.map