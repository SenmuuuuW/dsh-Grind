import type { Chalk } from './types.js';
import { type Fraction } from './exchange-number.js';
export declare const maximum: {
    states: number;
    steps: number;
};
export type Ask = 'value' | 'largest' | 'limit';
export interface State {
    id: string;
    name: string;
    amount: Fraction | undefined;
    index: number;
}
export interface Move {
    id: string;
    from: number;
    to: number;
    rate: Fraction;
}
export declare const key: (from: number, to: number) => string;
export declare function assemble(scene: Chalk): {
    states: State[];
    runId: string;
    steps: number;
    target: number;
    unit: string | undefined;
    measure: string | undefined;
    probability: boolean;
    ask: Ask;
    initial: Fraction[] | undefined;
    total: Fraction;
    onlySteady: boolean;
    moves: Move[];
    byPair: Map<string, Move>;
    matrix: Fraction[][];
    w: bigint[][];
    d: bigint;
};
export type Setup = ReturnType<typeof assemble>;
export declare function maxRate(a: Setup, i: number, j: number): Fraction;
//# sourceMappingURL=exchange-input.d.ts.map