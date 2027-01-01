import type { Chalk, Part } from './types.js';
export interface Vec {
    x: number;
    y: number;
}
export declare const add: (a: Vec, b: Vec) => Vec;
export declare const sub: (a: Vec, b: Vec) => Vec;
export declare const mul: (a: Vec, k: number) => Vec;
export declare const perp: (a: Vec) => Vec;
export declare const dot: (a: Vec, b: Vec) => number;
export declare const cross: (a: Vec, b: Vec) => number;
export declare const norm: (a: Vec) => number;
export declare const unit: (a: Vec) => Vec;
export declare const deg: number, tau: number;
export declare const trim: (n: number) => number;
export declare const radial: (theta: number) => Vec;
export declare const origin: Vec;
export declare const near: (a: number, b: number) => boolean;
export declare const pretty: (n: number, digits?: number) => string;
export declare const ticks = 120;
export type Branch = 1 | -1;
interface Base {
    part: Part;
    id: string;
}
export interface Pivot extends Base {
    kind: 'pivot';
    p: Vec;
}
export interface Gear extends Base {
    kind: 'gear';
    p: Vec;
    r: number;
    z?: number | undefined;
    m?: number | undefined;
    parent?: Gear | undefined;
    link: 'drive' | 'mesh' | 'coax';
    lane: number;
    /** Angle = phase + gain·input. A tooth centre or pitch landmark at zero. */
    phase: number;
    gain: number;
}
export interface Crank extends Base {
    kind: 'crank';
    p: Vec;
    r: number;
    base?: Pivot | Gear | undefined;
    phase: number;
    gain: number;
}
export interface Joint extends Base {
    kind: 'joint';
    a: Node;
    b: Node;
    ra: number;
    rb: number;
    branch: Branch;
}
export interface Slider extends Base {
    kind: 'slider';
    a: Node;
    r: number;
    rail: Vec;
    u: Vec;
    branch: Branch;
}
export interface Marker extends Base {
    kind: 'point';
    a: Node;
    b: Node;
    fraction: number;
    offset: number;
}
export type Node = Pivot | Gear | Crank | Joint | Slider | Marker;
export type Quantity = 'x' | 'y' | 'position' | 'speed' | 'angle' | 'rpm' | 'turns' | 'rate';
export interface Machine {
    ordered: Node[];
    byId: Map<string, Node>;
    gears: Gear[];
    links: (Crank | Slider | Joint | Marker)[];
    source: Gear | Crank;
    output: Node;
    quantity: Quantity;
    length: string;
    /** θ = start + sweep × at / 120. No non-uniform time remapping. */
    start: number;
    sweep: number;
    rpm?: number | undefined;
    at: number;
    end: number;
}
/** Resolve references in dependency order. A gear may feed several branches,
 * a fixed-length intersection may itself drive the next pair of links. */
export declare function machine(scene: Chalk): Machine;
export {};
//# sourceMappingURL=linkage-machine.d.ts.map