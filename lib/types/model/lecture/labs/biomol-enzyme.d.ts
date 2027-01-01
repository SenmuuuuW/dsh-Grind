import { type Params } from './lab-kit.js';
export declare const inhibition: readonly [{
    readonly name: readonly ["无抑制", "No inhibition"];
    readonly key: readonly ["无抑制", "None"];
    readonly alpha: 1;
    readonly prime: 1;
}, {
    readonly name: readonly ["竞争性抑制", "Competitive"];
    readonly key: readonly ["竞争", "Comp."];
    readonly alpha: 2;
    readonly prime: 1;
}, {
    readonly name: readonly ["反竞争性抑制", "Uncompetitive"];
    readonly key: readonly ["反竞争", "Uncomp."];
    readonly alpha: 1;
    readonly prime: 2;
}, {
    readonly name: readonly ["纯非竞争性抑制", "Pure noncompetitive"];
    readonly key: readonly ["纯非竞争", "Pure noncomp."];
    readonly alpha: 2;
    readonly prime: 2;
}, {
    readonly name: readonly ["混合型抑制", "Mixed inhibition"];
    readonly key: readonly ["混合", "Mixed"];
    readonly alpha: 3;
    readonly prime: 2;
}];
export declare function apparent(p: Params): {
    km: number;
    vmax: number;
    mode: number;
};
/** 单底物稳态、抑制剂快速可逆结合，EI 和 ESI 均不生成产物。权重同除一个分母，四态之和为 1。 */
export declare function rateAt(p: Params, s: number): {
    km: number;
    vmax: number;
    mode: number;
    s: number;
    e: number;
    es: number;
    ei: number;
    esi: number;
    v: number;
    free: number;
};
export declare function rateFrame(p: Params, t: number): {
    km: number;
    vmax: number;
    mode: number;
    s: number;
    e: number;
    es: number;
    ei: number;
    esi: number;
    v: number;
    free: number;
};
export declare const enzrate: import("./definitions.js").LessonLab;
//# sourceMappingURL=biomol-enzyme.d.ts.map