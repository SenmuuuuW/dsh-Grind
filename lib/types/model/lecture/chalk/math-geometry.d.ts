import type { Chalk, Part } from './types.js';
export declare const geoKinds: string[];
export type XY = [number, number];
export interface Item {
    part: Part;
    /** The point, vector tip, or ordered vertices. */
    ps: XY[];
    /** Construction lines, matrix sources or a circle radius. */
    via?: XY[] | undefined;
    /** A matrix acts on points, not labels or pixel coordinates. */
    images?: string[] | undefined;
    r?: number | undefined;
    note: string;
    caption?: string | undefined;
    value?: number | undefined;
}
export declare const origin: XY;
export declare const xy: ([x, y]: XY) => string;
export declare const plus: ([x, y]: XY, [u, v]: XY) => XY;
export declare const minus: ([x, y]: XY, [u, v]: XY) => XY;
export declare const times: ([x, y]: XY, k: number) => XY;
export declare const dot: ([x, y]: XY, [u, v]: XY) => number;
export declare const det: ([x, y]: XY, [u, v]: XY) => number;
export declare const length: ([x, y]: XY) => number;
export declare const corners: (g: Item) => XY[];
/** Resolve references in dependency order. A drag changes a free point, never a dependent one. */
export declare function geometryFor(scene: Chalk, zh: boolean): Item[];
//# sourceMappingURL=math-geometry.d.ts.map