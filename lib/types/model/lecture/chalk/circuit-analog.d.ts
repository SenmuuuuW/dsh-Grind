import type { Part } from './types.js';
import type { Given } from './circuit-values.js';
export declare const follower: RegExp;
export declare const positive: RegExp;
export declare const operational: RegExp;
export declare const rcMode: RegExp;
export declare const bridgeWord: RegExp;
export declare const diodeWord: RegExp;
export declare function ampWiring(inv: boolean, v: Part, r: Part | undefined, f: Part | undefined, op: Part): Part[];
export interface Assignment {
    parts: Part[];
    unitTest?: boolean;
    at?: number;
}
export declare function opAmp(text: string, g: Given[], example: boolean): Assignment;
export declare function capacitor(text: string, g: Given[], example: boolean): Assignment;
export declare function rectifier(text: string, g: Given[], example: boolean): Assignment;
//# sourceMappingURL=circuit-analog.d.ts.map