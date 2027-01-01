import type { Chalk, Part } from './types.js';
export type Algorithm = 'none' | 'bfs' | 'dfs' | 'dijkstra';
export type Display = 'graph' | 'list' | 'matrix' | 'both';
export type Order = 'input' | 'asc' | 'desc';
export interface Vertex {
    id: string;
    name: string;
    x?: number | undefined;
    y?: number | undefined;
}
export interface Edge {
    id: string;
    u: number;
    v: number;
    directed: boolean;
    weight: number;
    weighted: boolean;
}
export interface Arc {
    edge: Edge;
    from: number;
    to: number;
}
export interface Network {
    vertices: Vertex[];
    edges: Edge[];
    /** For undirected edges both orientations refer to the same edge. A loop has one entry. */
    rows: Arc[][];
    walk: Part | undefined;
    directed: boolean;
    weighted: boolean;
    unit: string;
    order: Order;
    view: Display;
    algorithm: Algorithm;
    start: number;
    target: number;
}
export declare const isVertex: (p: Part) => boolean;
export declare const nameOf: (p: Part) => string;
export declare function uniqueId(taken: Set<string>, stem: string): string;
/** Keep the display bounds explicit. Neither arithmetic nor the picture drops extra edges. */
export declare function checkGraph(scene: Chalk): string[];
export declare function network(scene: Chalk): Network;
export declare const lineName: (g: Network, e: Edge) => string;
export declare function cell(g: Network, row: number, col: number): {
    arcs: Arc[];
    text: string;
};
export declare const names: (g: Network, order: number[], sep?: string) => string;
export declare const fmt: (n: number) => string;
export declare const methodName: (a: Algorithm) => string;
export declare function graphLabel(g: Network, zh: boolean): string;
//# sourceMappingURL=graph-data.d.ts.map