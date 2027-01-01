import type { Params } from './lab-kit.js';
import type { Collection } from './definitions.js';
export declare function tally(p: Params, t: number): {
    h: number;
    o: number;
    goal: number;
    missingH: number;
    missingO: number;
    ok: boolean;
    f: number;
};
type V = [number, number, number];
export declare function molecule(p: Params, t: number): {
    kind: number;
    base: V[];
    points: V[];
    rotation: number;
    alpha: number;
    centre: string;
    end: string;
    formula: string;
};
export declare function balance(p: Params, t: number): {
    a: number;
    b: number;
    b0: number;
    endB: number;
    kf: number;
    kr: number;
    tau: number;
    total: number;
};
export declare const models: Collection;
/** 滴定管里装的是酸：把酸滴进碱。以前的课没写这一项，都是碱滴进酸。 */
export declare const acidIn: (p: Params) => boolean;
/** 电荷平衡 [H⁺]−[OH⁻]=D。碱过量时改用等价的共轭式，避免相消。 */
export declare function pH(p: Params, t: number): {
    dose: number;
    eq: number;
    extra: number;
    hydrogen: number;
    oh: number;
    ph: number;
    tEq: number;
};
/** 保留旧课的 12 s 时间点。超出旧半衰期窗口时改看前 4 个半衰期。 */
export declare const decaySpan: (p: Params) => number;
export declare function decay(p: Params, t: number): {
    fraction: number;
    left: number;
    made: number;
    rate: number;
};
export {};
//# sourceMappingURL=chemistry.d.ts.map