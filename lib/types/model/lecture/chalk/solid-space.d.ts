import { type Axis, type Extrusion, type Finish, type Point } from '../labs/drafting-solid.js';
import type { Chalk, Part } from './types.js';
import { type Revolved } from './solid-revolve.js';
export type { Axis, Finish, Point };
export declare const axes: Axis[];
export declare const basis: Point[];
export declare const letters: readonly ["x", "y", "z"];
export declare const dot: (a: Point, b: Point) => number;
export declare const cross: (a: Point, b: Point) => Point;
export declare const scale: (a: Point, b: number) => Point;
export declare const add: (a: Point, b: Point) => Point;
export declare const sub: (a: Point, b: Point) => Point;
export declare const unit: (a: Point) => Point;
export declare const pair: (a: Axis) => [Axis, Axis];
export declare const pretty: (n: number) => string;
export declare const isBody: (p: Part) => boolean;
export declare const limit = 64;
export interface Body {
    part: Part;
    id: number;
    a: Axis;
    center: Point;
    size: Point;
    r: number;
    finish: Finish;
    extrusion: Extrusion;
    holes: Hole[];
    start: Point;
    shift: Point;
    revolved?: Revolved | undefined;
}
export interface Hole {
    part: Part;
    id: number;
    a: Axis;
    center: Point;
    size: Point;
    r: number;
    blind: boolean;
    extrusion: Extrusion;
}
export interface Plane {
    part: Part;
    n: Point; /** n·p = pos, n is not necessarily normalised. */
    pos: number;
    eye: Point;
    distance: number; /** Range of pos in world units. */
    range: [number, number];
    axis?: Axis | undefined;
}
export interface World {
    bodies: Body[];
    plane?: Plane | undefined;
    end: number;
    at: number;
    views: boolean;
    unit: string;
}
export declare function span(b: Body, d: Point): [number, number];
/** Full extents stay fixed while a part slides. */
export declare function extent(bodies: Body[], d: Point, sweep?: boolean): [number, number];
export declare function world(scene: Chalk): World;
//# sourceMappingURL=solid-space.d.ts.map