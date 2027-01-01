import type { Part } from './types.js';
export interface StructurePlan {
    parts: Part[];
    example?: boolean;
    isomers?: boolean;
}
export declare function readStructure(source: string): StructurePlan;
//# sourceMappingURL=matter-read-molecule.d.ts.map