import { type Params } from './lab-kit.js';
export declare function bypassPlan(p: Params): {
    writers: {
        rd: number;
        n: number;
        load: boolean;
        ex: number;
    }[];
    recent: {
        rd: number;
        n: number;
        load: boolean;
        ex: number;
    };
    ex: number;
    end: number;
    load: boolean;
    forward: boolean;
    destination: number;
    code: string[];
};
export declare function bypassAt(p: Params, t: number): {
    cycle: number;
    probe: number;
    mem: {
        rd: number;
        n: number;
        load: boolean;
        ex: number;
    } | undefined;
    wb: {
        rd: number;
        n: number;
        load: boolean;
        ex: number;
    } | undefined;
    latch: number | undefined;
    selected: string | null;
    operand: number | undefined;
    sum: number | undefined;
    stalls: number;
    x1: number;
    x2: number;
    bubble: boolean;
    hold: boolean;
    writers: {
        rd: number;
        n: number;
        load: boolean;
        ex: number;
    }[];
    recent: {
        rd: number;
        n: number;
        load: boolean;
        ex: number;
    };
    ex: number;
    end: number;
    load: boolean;
    forward: boolean;
    destination: number;
    code: string[];
};
export declare function bypassStage(row: number, k: number, ex: number): string;
export declare const bypass: import("./definitions.js").LessonLab;
//# sourceMappingURL=sysarch-bypass.d.ts.map