import { type Params } from './lab-kit.js';
export declare function acState(p: Params, follower: boolean): {
    ic: number;
    beta: number;
    vt: number;
    load: number;
    gm: number;
    rpi: number;
    reflected: number;
    rin: number;
    gain: number;
};
export declare const therm: import("../physics/types.js").Control;
export declare const biasAxis: (p: Params) => import("../physics/types.js").Control;
export declare function gainLimit(p: Params, follower: boolean, icMax?: number): number;
export declare const acStep: (t: number) => number;
export declare const ceequiv: import("./definitions.js").LessonLab;
export declare const emfollower: import("./definitions.js").LessonLab;
//# sourceMappingURL=bjtguide-ac.d.ts.map