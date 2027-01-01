import type { Given } from './circuit-values.js';
import type { Part } from './types.js';
export declare const parallel: RegExp;
export declare const series: RegExp;
export declare function layoutRs(text: string, rs: Part[], g: Given[], a?: string, b?: string): Part[];
export declare function bridge(rs: Part[]): {
    a: string;
    b: string;
    id: string;
    kind: string;
}[];
//# sourceMappingURL=circuit-topology.d.ts.map