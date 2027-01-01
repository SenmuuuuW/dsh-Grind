import type { Params } from './lab-kit.js';
declare const states: readonly ["O", "L", "T"];
export type Pocket = typeof states[number];
export declare function rotorAt(p: Params, time: number): {
    n: number;
    t: number;
    whole: number;
    angle: number;
    atp: number;
    open: number;
    site: (i: number) => Pocket;
    protons: number;
    phase: number;
};
export declare function stateName(s: Pocket, zh: boolean): "Open" | "开放" | "松弛" | "Loose" | "紧密" | "Tight";
export declare const atprotor: import("./definitions.js").LessonLab;
export {};
//# sourceMappingURL=bioenergetics-rotor.d.ts.map