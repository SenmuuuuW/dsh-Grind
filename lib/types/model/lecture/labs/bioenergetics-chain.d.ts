import type { Params } from './lab-kit.js';
export declare const WATER = 5.5, COMPLETE = 8.5;
export declare const FLOW_IN = 0.26, FLOW_OUT = 0.68;
type Site = 'I' | 'III' | 'IV';
export type Outward = {
    site: Site;
    index: number;
    start: number;
    arrive: number;
};
export declare function chainAt(p: Params, time: number): {
    t: number;
    path: Outward[];
    viaII: boolean;
    first: number;
    third: number;
    fourth: number;
    out: number;
    water: number;
    chemical: number;
    progress: number;
    back: number;
    outside: number;
    angle: number;
};
export declare const respchain: import("./definitions.js").LessonLab;
export {};
//# sourceMappingURL=bioenergetics-chain.d.ts.map