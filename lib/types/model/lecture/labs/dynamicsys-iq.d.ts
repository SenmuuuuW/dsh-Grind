import { type Params } from './lab-kit.js';
export declare const symbolTime = 0.001;
export declare function symbolClock(z: number): string;
export type IQ = {
    i: number;
    q: number;
};
export declare const points: {
    k: number;
    bits: string;
    i: number;
    q: number;
}[];
export declare function voltage(v: IQ, z: number): number;
export declare function project(v: IQ, z: number): IQ;
export declare function receive(p: Params): {
    sent: {
        k: number;
        bits: string;
        i: number;
        q: number;
    };
    received: {
        i: number;
        q: number;
    };
};
export declare function decode(v: IQ, symbol: number): {
    chosen: {
        k: number;
        bits: string;
        i: number;
        q: number;
    };
    candidates: {
        k: number;
        bits: string;
        i: number;
        q: number;
    }[];
    changes: boolean[];
    errors: number;
    distance: number;
};
export declare function iqAt(p: Params, t: number): {
    sent: {
        k: number;
        bits: string;
        i: number;
        q: number;
    };
    received: {
        i: number;
        q: number;
    };
    z: number;
    tx: number;
    rx: number;
    estimate: IQ;
    decision: {
        chosen: {
            k: number;
            bits: string;
            i: number;
            q: number;
        };
        candidates: {
            k: number;
            bits: string;
            i: number;
            q: number;
        }[];
        changes: boolean[];
        errors: number;
        distance: number;
    } | undefined;
};
export type SymbolState = ReturnType<typeof iqAt>;
export declare const iqdecision: import("./definitions.js").LessonLab;
//# sourceMappingURL=dynamicsys-iq.d.ts.map