import { type Text } from './lab-kit.js';
export declare const principles: Text[];
export declare const related: number[];
export declare const guidePhase: (t: number) => number;
export declare const guideTime: (phase: number) => number;
/** The schematic clock points at a lobe, polarity or disturbance. No
 * sample of the illustrative sweep is returned as a measured quantity. */
export declare function qualitative(mode: number, t: number, zh: boolean): {
    mode: number;
    at: number;
    sign: number;
    pos: boolean;
    zero: boolean;
    name: string;
    state: string;
    diode: boolean;
    on: boolean;
    pair: number;
    route: string;
    result: string;
};
export declare const signalguide: import("./definitions.js").LessonLab;
//# sourceMappingURL=signalguide-guide.d.ts.map