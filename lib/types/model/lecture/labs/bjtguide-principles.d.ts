import { type Params, type Text } from './lab-kit.js';
export declare const guideNames: Text[];
export declare const guideMode: (p: Params) => number;
export declare const swingLimit = 0.68;
export declare function collectorWave(m: number, f: number): {
    input: number;
    output: number;
    high: boolean;
    low: boolean;
    limit: string | undefined;
};
export declare const guideKeys: string[];
export declare function guideState(p: Params, t: number, zh: boolean): {
    m: number;
    f: number;
    k: number;
    input: number;
    wave: {
        input: number;
        output: number;
        high: boolean;
        low: boolean;
        limit: string | undefined;
    };
    side: number;
    title: string;
    phase: string;
    effect: string;
    rule: string;
    zh: boolean;
    topic: string;
    wiring: import("./bjtguide-hybrid.js").HybridWiring | undefined;
    detail: {
        name: Text;
        why: Text;
        rule: string;
        effect: Text;
        note: Text;
    } | undefined;
    layout: number;
};
export type GuideState = ReturnType<typeof guideState>;
export declare const bjtguide: import("./definitions.js").LessonLab;
//# sourceMappingURL=bjtguide-principles.d.ts.map