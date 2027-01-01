import type { Chalk, Change, Inquiry, Part, Revise } from './types.js';
import { type Gear, type Machine } from './linkage-machine.js';
/** Validate the resolved effect of a proposal; the board owns history and
 * commits the original patch to the still-bound scene. */
export declare function resolve(scene: Chalk): Chalk;
export declare function preview(scene: Chalk, a: Revise): Chalk;
export declare function insertIdler(m: Machine, follower: Gear, teeth: number): {
    add: Part[];
    set: Change[];
    focus: string[];
};
export declare function removeIdler(m: Machine, idler: Gear): {
    drop: string[];
    set: Change[];
    focus: string[];
};
export declare function change(q: Inquiry): Revise | undefined;
//# sourceMappingURL=linkage-change.d.ts.map