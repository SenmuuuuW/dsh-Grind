import type { Chalk } from './types.js';
import { type Fraction } from './exchange-number.js';
/** All amounts for a period are read from the old row. No state can re-export a new arrival. */
export declare function advance(initial: Fraction[], w: bigint[][], d: bigint, steps: number): {
    n: bigint;
    d: bigint;
}[][];
export declare function compute(scene: Chalk): {
    result: {
        groups: {
            members: number[];
            stationary: Fraction[];
            period: number;
            oscillation: number;
            total: Fraction;
        }[];
        mean: Fraction[];
        period: number;
        fixed: boolean;
    };
    history: {
        n: bigint;
        d: bigint;
    }[][];
    finish: {
        n: bigint;
        d: bigint;
    }[];
    end: number;
    leaders: import("./exchange-input.js").State[];
    states: import("./exchange-input.js").State[];
    runId: string;
    steps: number;
    target: number;
    unit: string | undefined;
    measure: string | undefined;
    probability: boolean;
    ask: import("./exchange-input.js").Ask;
    initial: Fraction[] | undefined;
    total: Fraction;
    onlySteady: boolean;
    moves: import("./exchange-input.js").Move[];
    byPair: Map<string, import("./exchange-input.js").Move>;
    matrix: Fraction[][];
    w: bigint[][];
    d: bigint;
};
export type Schedule = ReturnType<typeof compute>;
export type Phase = 'inputs' | 'depart' | 'arrive' | 'balance';
export declare function frame(a: Schedule, at?: number, group?: number): {
    at: number;
    phase: Phase;
    before: number;
    after: number;
    shown: number;
    src: Fraction[];
    dst: Fraction[];
    cells: {
        n: bigint;
        d: bigint;
    }[][];
};
export type Frame = ReturnType<typeof frame>;
export declare const share: (q: Fraction, total: Fraction) => number;
export declare const moved: (a: Schedule, f: Frame, i: number) => {
    kept: {
        n: bigint;
        d: bigint;
    };
    sent: {
        n: bigint;
        d: bigint;
    };
    received: {
        n: bigint;
        d: bigint;
    };
};
//# sourceMappingURL=exchange-model.d.ts.map