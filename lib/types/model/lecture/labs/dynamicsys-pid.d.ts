import { type Params } from './lab-kit.js';
export declare const h = 0.1, drop = 2, finish = 6;
export declare function sampleClock(time: number): string;
export declare function advance(y: number, u: number, seconds: number): number;
export declare function pidLoop(p: Params): {
    rows: {
        k: number;
        time: number;
        sample: number;
        r: number;
        e: number;
        P: number;
        I: number;
        D: number;
        v: number;
        u: number;
        held: boolean;
        clipped: boolean;
    }[];
    at: (t: number) => {
        t: number;
        y: number;
        k: number;
        time: number;
        sample: number;
        r: number;
        e: number;
        P: number;
        I: number;
        D: number;
        v: number;
        u: number;
        held: boolean;
        clipped: boolean;
    };
};
export type Loop = ReturnType<typeof pidLoop>;
export type LoopPoint = ReturnType<Loop['at']>;
export declare const pidclamp: import("./definitions.js").LessonLab;
//# sourceMappingURL=dynamicsys-pid.d.ts.map