import { type Params } from './lab-kit.js';
export declare function pulseAt(p: Params, time: number): {
    t: number;
    positive: {
        from: number;
        to: number;
        start: number;
        end: number;
        length: number;
    };
    negative: {
        from: number;
        to: number;
        start: number;
        end: number;
        length: number;
    };
    plus: number;
    minus: number;
    y: number;
};
export type Pulse = ReturnType<typeof pulseAt>;
export declare function corners(p: Params): {
    start: number;
    join: number;
    right: number;
    back: number;
    leave: number;
    clear: number;
};
export declare function pulseEnd(p: Params): number;
export declare function pulseGraph(p: Params, t: number): {
    t: number;
    y: number;
}[];
export declare function pulseBound(p: Params): number;
export declare const pulseconv: import("./definitions.js").LessonLab;
//# sourceMappingURL=dynamicsys-pulse.d.ts.map