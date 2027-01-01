import { type Params } from './lab-kit.js';
export declare const scanEnd = 8;
export declare function wallTimes(R: number, r: number): readonly [number, number];
export declare function shaft(p: Params, t: number): {
    R: number;
    r: number;
    T: number;
    L: number;
    G: number;
    left: number;
    right: number;
    x: number;
    areaRatio: number;
    polarRatio: number;
    J: number;
    slope: number;
    local: number | null;
    peak: number;
    phi: number;
    deg: number;
    strain: number;
} | null;
export type Shaft = NonNullable<ReturnType<typeof shaft>>;
export declare const boreLabel: (zh: boolean) => "孔内无材料" | "No material";
export declare function shaftNote(p: Params, t: number, zh: boolean): string;
export declare const shafttwist: import("./definitions.js").LessonLab;
//# sourceMappingURL=mechanisms-shaft.d.ts.map