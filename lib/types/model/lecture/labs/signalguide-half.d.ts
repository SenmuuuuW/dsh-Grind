import { type Params } from './lab-kit.js';
/** One cycle occupies six playback seconds. The clock on the drawing is phase
 * unless a frequency was actually given. Missing R is never a short circuit. */
export declare const cycle = 6;
export declare function sine(t: number): number;
export declare function halfCycle(p: Params): {
    vp: number;
    drop: number;
    rl: number;
    hz: number;
    peak: number;
    avg: number;
    rms: number;
    on: number;
    off: number;
    angle: number;
    at: (time: number) => {
        vin: number;
        v: number;
        vd: number;
        live: boolean;
        edge: boolean;
        phase: number;
        ms: number | null;
        current: number | null;
    };
};
type Point = ReturnType<ReturnType<typeof halfCycle>['at']>;
export declare const diodeState: (s: Point, zh: boolean) => "截止" | "Off" | "导通" | "Conducting" | "门槛 · 零电流" | "Threshold · no current" | "反偏截止" | "Reverse blocked";
export declare const halfrect: import("./definitions.js").LessonLab;
export {};
//# sourceMappingURL=signalguide-half.d.ts.map