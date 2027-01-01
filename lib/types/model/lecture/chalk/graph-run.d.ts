import type { Chalk, Study } from './types.js';
import { type Arc, type Network } from './graph-data.js';
export interface Frame {
    active: number;
    arc: Arc | undefined;
    event: 'ready' | 'take' | 'visit' | 'skip' | 'relax' | 'leave' | 'done';
    order: number[];
    front: number[];
    parent: (Arc | undefined)[];
    distance: string[];
    /** Previous finite label of the vertex relaxed in this frame. */
    previousCost?: string;
    caption: string;
}
export declare const traversalPath: (frame: Frame, to: number) => Arc[];
/** Highlight a route only when it has actually been discovered. A relaxed
 * estimate may still shrink before the goal comes out of the priority queue. */
export declare function visibleRoute(g: Network, f: Frame): {
    arcs: Arc[];
    final: boolean;
    total: string;
} | undefined;
export declare function pathText(g: Network, f: Frame, zh: boolean): string;
/** An ordered, connected selection can be a second itinerary. It is
 * compared only after the target has been settled. Never re-label a
 * tentative path, or add unrelated selected edges into one route. */
export declare function comparedRoute(g: Network, f: Frame, focus: readonly string[]): {
    arcs: Arc[];
    total: string;
    final: boolean;
} | undefined;
export declare function frames(g: Network, zh: boolean): Frame[];
export declare function frameOf(scene: Chalk, zh: boolean): {
    g: Network;
    trace: Frame[];
    now: Frame;
};
export declare function study(scene: Chalk, zh: boolean): Study;
//# sourceMappingURL=graph-run.d.ts.map