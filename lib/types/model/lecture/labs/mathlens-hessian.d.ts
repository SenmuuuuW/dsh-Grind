import { type Params } from './lab-kit.js';
export declare function hessianAt(p: Params, t: number): {
    c: number;
    q: number;
    s: number;
    angle: number;
    u: number;
    v: number;
    quad: number;
    quartic: number;
    section: (r: number) => number;
    surface: (a: number, b: number) => number;
    z: number;
    D: number;
    state: string;
};
type Cut = ReturnType<typeof hessianAt>;
export declare const hessianText: (state: Cut["state"], zh: boolean) => "鞍点" | "Saddle point" | "严格极小点" | "Strict local minimum" | "非严格极小点" | "Non-strict local minimum";
export declare const hessiancut: import("./definitions.js").LessonLab;
export {};
//# sourceMappingURL=mathlens-hessian.d.ts.map