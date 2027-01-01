import { type Params } from './lab-kit.js';
export declare const mbHalf = 2.8;
/** p 和 P50 同为 Torr。用半饱和分压作尺度，阈值 p=0 单独取极限。 */
export declare function oxygenShare(p: number, half: number, hill: number): number;
export declare function oxygenAt(p: Params, pressure: number): {
    pressure: number;
    hb: number;
    mb: number;
    independent: number;
    mean: number;
    half: number;
    h: number;
};
export declare function oxygenFrame(p: Params, t: number): {
    pressure: number;
    hb: number;
    mb: number;
    independent: number;
    mean: number;
    half: number;
    h: number;
};
export declare const oxybind: import("./definitions.js").LessonLab;
//# sourceMappingURL=biomol-oxygen.d.ts.map