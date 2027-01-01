import { type Machine, type Node, type Vec } from './linkage-machine.js';
export type Block = 'rail' | 'far' | 'near' | 'coincident' | 'underdetermined' | 'upstream';
export interface Stop {
    node: Node;
    reason: Block;
    /** Real gap or distance between circle centres; never a substitute pose. */
    distance: number;
}
export interface State {
    p: Vec;
    /** Derivatives with respect to the signed input angle, in radians.
     * At tangencies the position can be known while these are not unique. */
    v?: Vec | undefined;
    angle?: number | undefined;
    gain?: number | undefined;
    travel?: number | undefined;
    rate?: number | undefined;
    /** Distinguish a regular output extremum from branch coalescence. */
    dead?: boolean | undefined;
    singular?: boolean | undefined;
}
export interface Pose {
    states: Map<string, State>;
    stops: Stop[];
    input: number;
    delta: number;
    fraction: number;
    output: State | undefined;
    reading: number | undefined;
}
export declare function read(m: Machine, state: State, delta: number): number | undefined;
export declare function readingUnit(m: Machine, zh: boolean): string;
export declare function pose(m: Machine, fraction?: number): Pose;
export declare function labelOf(n: Node): string;
//# sourceMappingURL=linkage-solve.d.ts.map