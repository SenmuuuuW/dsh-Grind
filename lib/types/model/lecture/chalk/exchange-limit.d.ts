import { type Fraction } from './exchange-number.js';
export declare function longRun(w: bigint[][], d: bigint, initial: Fraction[] | undefined): {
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
//# sourceMappingURL=exchange-limit.d.ts.map