import type { Network } from './graph-data.js';
export declare const properties: readonly ["none", "components", "strong", "degree", "bipartite", "dag", "tree"];
export type Property = typeof properties[number];
export interface Finding {
    caption: string;
    badge?: number[];
    degrees?: {
        into: number;
        out: number;
    }[];
    two?: boolean;
    /** A walk that proves an obstruction. Includes the return to its first vertex. */
    cycle?: number[];
}
export declare function propertyOf(s: string): Property | undefined;
export declare function components(rows: number[][], strong: boolean): {
    groups: number[][];
    numbers: number[];
};
export declare function directedDegrees(g: Network): {
    into: number;
    out: number;
}[] | undefined;
export declare function finding(g: Network, zh: boolean): Finding | undefined;
//# sourceMappingURL=graph-property.d.ts.map