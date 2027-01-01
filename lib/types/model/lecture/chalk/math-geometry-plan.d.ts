import type { Inquiry, Part, Proposal } from './types.js';
import { type Transform, type Vertex } from './math-shape-rule.js';
export declare const geoCue: RegExp;
export declare const matrixCue: RegExp;
interface Coord {
    id: string;
    x: number;
    y: number;
    named: boolean;
}
export declare function coords(s: string): Coord[];
export declare function readMatrix(raw: string): {
    matrix: Transform | undefined;
    rest: string;
    bad?: boolean;
};
export interface MappedShape {
    vertices: Vertex[];
    polygon: boolean;
    matrix: Transform | undefined;
    bad: boolean;
}
export declare function shapeGiven(raw: string): MappedShape | undefined;
export declare function sourceParts(s: MappedShape): Part[];
export declare const threeSides: (s: string) => number[] | undefined;
export declare function followGeo(q: Inquiry): Proposal | undefined;
export declare function planGeo(q: Inquiry): Proposal | undefined;
export {};
//# sourceMappingURL=math-geometry-plan.d.ts.map