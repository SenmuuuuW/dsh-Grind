import { type Params } from './lab-kit.js';
export declare const cycle = 8;
export declare const crankAngle: (t: number) => number;
export declare function crankPoint(r: number, l: number, t: number): {
    deg: number;
    ax: number;
    ay: number;
    x: number;
    run: number;
};
export declare function crank(p: Params, t: number): {
    r: number;
    l: number;
    rpm: number;
    push: number;
    velocity: number;
    torque: number;
    thrust: number;
    arm: number;
    hx: number;
    hy: number;
    dead: boolean;
    seconds: number;
    deg: number;
    ax: number;
    ay: number;
    x: number;
    run: number;
} | null;
export declare function crankTime(r: number, l: number, distance: number, returning: boolean): number;
export declare function crankScale(p: Params): {
    min: number;
    max: number;
    step: number;
    start: number;
};
export declare const slidercrank: import("./definitions.js").LessonLab;
//# sourceMappingURL=mechanisms-crank.d.ts.map