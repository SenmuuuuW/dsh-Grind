import { type Params } from './lab-kit.js';
/** C、q 与各物种浓度一律用 mmol/L。ratio 是初态平衡浓度比，不是名义投料比。 */
export declare function pairAt(total: number, pka: number, ph: number): {
    ph: number;
    ha: number;
    base: number;
    h: number;
    oh: number;
    beta: number;
    all: number;
};
export declare const initialPH: (p: Params) => number;
export declare function equivalent(p: Params, ph: number): number;
/** dq/dpH = β_pair + ln(10)([H⁺]+[OH⁻]) 恒正。越过缓冲区仍可求解。 */
export declare function bufferAt(p: Params, q: number): {
    q: number;
    start: number;
    change: number;
    before: {
        ph: number;
        ha: number;
        base: number;
        h: number;
        oh: number;
        beta: number;
        all: number;
    };
    ph: number;
    ha: number;
    base: number;
    h: number;
    oh: number;
    beta: number;
    all: number;
};
export declare const bufferFrame: (p: Params, t: number) => {
    q: number;
    start: number;
    change: number;
    before: {
        ph: number;
        ha: number;
        base: number;
        h: number;
        oh: number;
        beta: number;
        all: number;
    };
    ph: number;
    ha: number;
    base: number;
    h: number;
    oh: number;
    beta: number;
    all: number;
};
export declare const bufferpair: import("./definitions.js").LessonLab;
//# sourceMappingURL=biomol-buffer.d.ts.map