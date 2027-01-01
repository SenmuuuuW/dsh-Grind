import type { Chalk, Part } from './types.js';
export interface XY {
    x: number;
    y: number;
}
export interface Vec extends XY {
    id: string;
    label: string;
}
export declare const rad: number;
export declare const fieldK = 8.9875517923;
export declare const mag: (v: XY) => number;
export declare const plus: (a: XY, b: XY) => XY;
export declare const scale: (v: XY, n: number) => XY;
export declare const dot: (a: XY, b: XY) => number;
export declare const zero: {
    x: number;
    y: number;
};
export declare const sum: (a: XY[]) => XY;
export declare const unit: (angle: number) => XY;
export declare const fmt: (n: number) => string;
export declare const pair: (p: XY) => string;
export declare const n: (item: Part, key: string, otherwise?: number) => number;
export declare const pos: (p: Part) => {
    x: number;
    y: number;
};
export declare const degree: (v: XY) => number;
export declare const clockOf: (s: Chalk) => Part | undefined;
export declare const level: (s: Chalk) => number;
export declare const where: (s: Chalk) => "probe" | "ray" | "body";
export declare const vector: (p: Part) => XY;
export interface Motion {
    t: number;
    position: XY;
    velocity: XY;
    net: XY;
    forces: Vec[];
    acceleration: XY;
    start: XY;
    hold: boolean;
    normal: number;
    friction: number;
}
/** Integrate exactly at every switch time, including the instant at which sliding stops. */
export declare function motionAt(s: Chalk, body: Part, t: number, zh?: boolean): Motion;
export declare const coulomb: (probe?: Part) => number;
export declare function fieldAt(s: Chalk, point: XY, probe?: Part | undefined): Vec[];
export declare function probeAt(s: Chalk, probe: Part): {
    position: {
        x: number;
        y: number;
    };
    fields: Vec[];
    E: {
        x: number;
        y: number;
    };
    B: number;
    v: {
        x: number;
        y: number;
    };
    electric: XY;
    magnetic: XY;
    total: XY;
};
export interface Beam {
    id: string;
    start: XY;
    stop: XY;
    incident: number;
    angle: number;
    n1: number;
    n2: number;
    mode: 'transmit' | 'reflect' | 'critical' | 'incoming';
}
/** Parallel planes. Positive angle points to the right. Keep the reflected leg, even at a lower layer. */
export declare function trace(s: Chalk): Beam[];
//# sourceMappingURL=motion-calc.d.ts.map