import type { Chalk, Part, Study } from './types.js';
import { type Formula } from './matter-formula.js';
export interface Species {
    id: string;
    side: 'left' | 'right';
    formula: Formula;
    n: number;
}
export interface Row {
    symbol: string;
    left: number;
    right: number;
    delta: number;
    contributions: number[];
}
export type Ratio = number[] | 'ambiguous' | 'impossible' | 'large' | 'partial';
export declare function readSpecies(p: Part): Species;
export declare function balance(scene: Chalk): {
    species: Species[];
    rows: {
        symbol: string;
        left: number;
        right: number;
        delta: number;
        contributions: number[];
    }[];
    problem: {
        symbol: string;
        left: number;
        right: number;
        delta: number;
        contributions: number[];
    } | undefined;
    selected: {
        symbol: string;
        left: number;
        right: number;
        delta: number;
        contributions: number[];
    } | undefined;
    end: number;
    at: number;
    ratio: Ratio;
    balanced: boolean;
    both: boolean;
    expression: string;
    arrow: string;
    missingIndex: number;
    prompt: Species | undefined;
};
export type Balance = ReturnType<typeof balance>;
export declare function rowText(r: Row, zh: boolean): string;
export declare function diagnosis(b: Balance, zh: boolean): "另一侧还没写全，现在只能数已有的原子和电荷。" | "Finish the other side before checking conservation." | "所有元素和总电荷两边都相同。配平不说明反应一定发生。" | "All elements and the total charge match. This does not prove feasibility." | "守恒条件不能确定唯一比例。还缺独立条件或可行性检查。" | "Conservation alone gives no unique ratio. Check feasibility or give another constraint." | "不改物质就找不到全为正的系数。请核对两边的化学式和电荷。" | "No all-positive ratio exists. Check formulas, charges and missing species." | "最简整数比超出了可显示的系数范围。" | "The smallest ratio exceeds the coefficient range." | "还没配平。只改式子前面的系数，分子里的下标不动。" | "Change coefficients, keeping subscripts fixed.";
export declare function equationStudy(b: Balance, zh: boolean): Study;
//# sourceMappingURL=matter-balance.d.ts.map