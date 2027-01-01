import type { Change, Chalk, Part, Revise } from './types.js';
import { type Beam, type Node, type XY } from './rig-geo.js';
import { type Rig } from './rig-solve.js';
export type Edit = Omit<Revise, 'type' | 'target'>;
export declare function preview(scene: Chalk, patch: Edit): Chalk;
export declare function update(scene: Chalk, patch: Edit): Edit;
export declare function retarget(r: Rig, config: Omit<Change, 'id'>, other?: Edit): Edit;
export declare function stepFor(r: Rig, patch: Edit): Edit;
export declare function changePoint(r: Rig, p: Node, u: XY): Change;
export declare function moveAlong(p: Node, b: Beam, d: number): Change;
export declare function components(p: Part, F: number, deg: number): Change;
export declare function newPoint(r: Rig, b: Beam, d: number): Part;
export declare function addForce(r: Rig, b: Beam, d: number, value: number, degree: number): Edit;
export declare function removeLoad(r: Rig, p: Part, zh: boolean): Edit;
export declare function editableValues(p: Part, r: Rig, zh: boolean): {
    keys: {
        k: string;
        name: string;
        unit: string;
        v: number;
    }[];
    tip: string;
};
//# sourceMappingURL=rig-edit.d.ts.map