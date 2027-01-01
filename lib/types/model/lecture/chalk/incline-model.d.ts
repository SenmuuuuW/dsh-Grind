import type { Chalk, Part } from './types.js';
export declare const end = 240;
export declare const rad: number;
export declare const say: (zh: boolean) => (cn: string, en: string) => string;
export declare const num: (x: number, d?: number) => string;
export declare const fail: (text: string) => never;
export declare const why: (e: unknown) => string;
export declare function near(a: number, b: number): boolean;
export declare function diff(a: number, b: number): number;
export type State = 'up' | 'down' | 'rest';
export type Decision = 'stay' | 'slide' | 'open';
export type Stage = State | 'turn' | 'unknown';
export interface Grade {
    angle: number;
    sin: number;
    cos: number;
    tan: number;
    approximate: boolean;
}
export interface Ramp extends Grade {
    plane: Part;
    block: Part;
    m: number | undefined;
    g: number | undefined;
    mu: number | undefined;
    limit: number | undefined;
    /** Along-slope forces are fractions of weight, accelerations fractions of g. Uphill is positive. */
    kinetic: number | undefined;
    cap: number | undefined;
    up: number | undefined;
    down: number | undefined;
    decision: Decision;
    state: State;
    speed: number | undefined;
    /** A named observation time, never a substitute for an unspecified time. */
    time: number | undefined;
}
export interface Frame {
    ramp: Ramp;
    at: number;
    stage: Stage;
    /** Frame of zero speed. Undefined if absent or outside a requested observation interval. */
    turn: number | undefined;
    friction: number | undefined;
    acceleration: number | undefined;
    velocity: number | undefined;
    t: number | undefined;
    x: number | undefined;
    stopTime: number | undefined;
    stopDistance: number | undefined;
    backTime: number | undefined;
    backSpeed: number | undefined;
    /** Position on the illustrated part of the slope, between -1 and 1. */
    position: number;
    /** Signed velocity / initial speed when this ratio is known. */
    relative: number | undefined;
    /** Exact range on the pictured path when distance is known. */
    extent: number | undefined;
}
export declare function grade(p: Part): Grade;
export declare function read(scene: Chalk): Ramp;
export declare function solve(scene: Chalk): Frame;
//# sourceMappingURL=incline-model.d.ts.map