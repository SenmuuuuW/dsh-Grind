import type { Chalk, Part } from './types.js';
export interface XY {
    x: number;
    y: number;
}
export interface Node extends XY {
    id: string;
    p: Part;
    on?: string;
    fraction?: number;
}
export interface Beam {
    id: string;
    p: Part;
    a: Node;
    b: Node;
    len: number;
    axis: XY;
}
export type Ask = 'arm' | 'moment' | 'reaction' | 'sum' | 'balance' | 'force' | 'extension';
export interface Scene {
    source: Chalk;
    nodes: Node[];
    beams: Beam[];
    parts: Part[];
    config?: Part | undefined;
    origin: Node;
    l: string;
    u: string;
    lm: number;
    un: number;
    point: (id?: unknown) => Node;
    span: number;
}
export declare const pt: (x?: number, y?: number) => XY;
export declare const add: (a: XY, b: XY) => XY;
export declare const sub: (a: XY, b: XY) => XY;
export declare const mul: (a: XY, t: number) => XY;
export declare const dot: (a: XY, b: XY) => number;
export declare const cross: (a: XY, b: XY) => number;
export declare const length: (a: XY) => number;
export declare const unit: (a: XY) => XY;
export declare const normal: (a: XY) => XY;
export declare const angle: (a: XY) => number;
export declare function axis(deg: number): XY;
export declare const atAlong: (a: XY, b: XY, t: number) => XY;
export declare const tol: (size: number) => number;
export declare const small: (v: number, size: number) => number;
export declare const text: (zh: boolean) => (cn: string, en: string) => string;
export declare function n(v: number, precision?: number): string;
export declare function checked(v: unknown, name: string, min?: number, max?: number): number;
export declare function choose(v: unknown, options: string[], name: string): string;
export declare function ref(v: unknown): string;
export declare function pointOn(v: XY, b: Beam): boolean;
export declare const isBeam: (p: Part) => boolean;
export declare const isSupport: (p: Part) => boolean;
export declare const isForce: (p: Part) => boolean;
export declare const isCouple: (p: Part) => boolean;
export declare const isLink: (p: Part) => boolean;
export declare const onBody: (s: Scene, a: XY) => boolean;
export declare function resolve(source: Chalk): Chalk;
export declare function geometry(source: Chalk): Scene;
//# sourceMappingURL=rig-geo.d.ts.map