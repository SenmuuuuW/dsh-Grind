import { type Body, type Hole, type Plane, type Point, type World } from './solid-space.js';
export type Outline = 'empty' | 'point' | 'edge' | 'polygon' | 'disk' | 'triangle' | 'rectangle' | 'ellipse' | 'arc' | 'oblique' | 'profile';
export interface Section {
    body: Body;
    outline: Outline;
    points: Point[];
    area?: number | undefined;
    radius?: number | undefined;
    /** 旋转体切出圆环时里面那个圆的半径。 */
    inner?: number | undefined;
    removed: number;
    distance: number;
}
export declare function frameOf(n: Point): {
    eye: Point;
    up: Point;
    right: Point;
};
/** Intersect the 12 edges, de-duplicate shared vertices and walk the convex
 * polygon in its own plane. The area is independent of the camera's tilt. */
export declare function rectangleSection(b: Body, p: Plane): Point[];
export declare function section(b: Body, p: Plane): Section;
export declare function volume(b: Body): number;
export declare function footprint(w: World): Point;
/** Do not sum overlapping parts. A shaft/bore pair reports signed radial
 * clearance and current axial overlap, not a fit grade or a stress. */
export declare function fits(w: World): {
    shaft: Body;
    hole: Hole;
    gap: number;
    overlap: number;
    eccentricity: number;
}[];
//# sourceMappingURL=solid-section.d.ts.map