import { type Params } from './lab-kit.js';
export declare const sweep = 6;
export declare const needsUpper: (p: Params) => boolean;
/** Static sweep. No current enters either op-amp terminal. In overload KCL
 * still holds at the summing node, while V− = V+ no longer holds. */
export declare function inverter(p: Params, t: number): {
    vin: number;
    rin: number;
    rf: number;
    limit: number;
    neg: number;
    left: number | null;
    right: number | null;
    gain: number;
    knee: number | null;
    stopAt: number | null;
    linear: number;
    output: number;
    edge: boolean;
    clipped: boolean;
    minus: number;
    current: number;
};
type Amp = ReturnType<typeof inverter>;
export declare const ampState: (s: Amp, zh: boolean) => "刚到限值" | "线性区" | "Linear" | "上限幅" | "Upper clip" | "下限幅" | "Lower clip" | "At limit";
export declare function invScale(p: Params): {
    min: number;
    max: number;
    step: number;
    start: number;
};
export declare const invamp: import("./definitions.js").LessonLab;
export {};
//# sourceMappingURL=signalguide-inv.d.ts.map