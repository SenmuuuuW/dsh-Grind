import type { Charge, Result } from './circuit-solve.js';
import type { Edge } from './circuit-net.js';
import type { Chalk, Revise } from './types.js';
export interface RC {
    readonly r: Edge;
    readonly c: Edge;
    readonly clock: Charge;
    readonly source: Edge | undefined;
    readonly v0: number;
}
export declare const sameRC: (a: number, b: number) => boolean;
/** Check connectivity as well as values. Walk from R.b towards C to recover
 * the sign of the drop, also for a reversed part or a discharging capacitor. */
export declare function seriesRC(s: Result): RC | undefined;
export declare const resistorAt: (loop: RC, seconds: number) => number;
/** Keep the original span where an integer frame exists. Otherwise the caller
 * can explicitly request a shorter / longer window ending exactly at t. */
export declare function locateRC(scene: Chalk, loop: RC, time: number, focus: string): Revise | undefined;
export declare function loopOf(scene: Chalk): RC | undefined;
//# sourceMappingURL=circuit-rc.d.ts.map