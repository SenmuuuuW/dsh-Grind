import { type Machine, type Slider } from './linkage-machine.js';
import { type Pose } from './linkage-solve.js';
export interface Landmark {
    what: 'dead' | 'singular';
    id: string;
    fraction: number;
    /** Magnitude of the input sweep to arrive there from the initial pose. */
    sweep: number;
}
export interface Path {
    samples: Pose[];
    marks: Landmark[];
    blocked: boolean;
    singular: boolean;
    fast: boolean;
}
/** Exact geometric events for the first dyad after a crank. Reject the
 * other assembly branch by checking the original constraints at the angle. */
export declare function landmarks(m: Machine): Landmark[];
/** The clock is uniform in input angle. Critical positions are *additional
 * plot samples*, never shifted playback ticks. Preserve gaps in infeasible arcs. */
export declare function path(m: Machine): Path;
export declare function driveExtent(m: Machine, link: Slider): {
    min: number;
    max: number;
    stroke: number;
    traversed: boolean;
} | undefined;
//# sourceMappingURL=linkage-path.d.ts.map