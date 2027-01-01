import type { Chalk, Part } from './types.js';
/** Playback frames are zero-based. Finite convolution can start at a signed sample index. */
export interface Network {
    parts: Part[];
    at: number;
    end: number;
    origin: number;
    dt?: number | undefined;
    byId: Map<string, Part>;
}
export declare const gates: string[];
export declare const multi: string[];
export declare const sources: string[];
export declare const sampling: (p: Part) => boolean;
export declare const args: (p: Part) => string[];
export declare const digital: (p: Part) => boolean;
export declare const symbol: (p: Part) => string;
export declare function invalid(detail: string): never;
export declare function num(p: Part, k: string, otherwise?: number): number;
/** The expansion has one column per original x[k]. Its second index j
 * may address zero padding, but k+j must be a real output of this pair.
 * This also bounds j by the input lengths, even on a longer shared clock. */
export declare function checkColumn(x: Part, h: Part, k: number, j: number): void;
/** Each entry keeps its absolute index. Reversing one array does not change its origin. */
export declare const firstSample: (p: Part) => number;
export declare const sampleCount: (p: Part) => number;
export declare function rangeForOutput(p: Part, byId: Map<string, Part>): {
    first: number;
    last: number;
};
export declare const indexAt: (net: Network, frame?: number) => number;
export declare function compile(scene: Chalk): Network;
/** Public bridge for narration. Pass the resolved chalk, never store signed n in at. */
export declare function frameForSample(scene: Chalk, n: number): number;
export declare function bitIndex(p: Part, n: number): number;
export declare function source(p: Part, n: number, dt: number): number;
//# sourceMappingURL=signal-network.d.ts.map