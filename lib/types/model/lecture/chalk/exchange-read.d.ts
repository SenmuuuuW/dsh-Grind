import { type Fraction } from './exchange-number.js';
export declare const number: string;
export declare const label: string;
export declare const direction: string;
export declare const invitation: string;
export declare function normal(input: string): string;
export declare const scalar: (s: string) => Fraction;
export declare function vector(s: string): Fraction[];
export interface Interval {
    a: number;
    b: number;
}
export declare const extent: (m: RegExpMatchArray) => Interval;
export declare function mask(text: string, exclusions: Interval[]): string;
export declare function matrix(text: string): {
    m: Fraction[][];
    span: Interval;
    column: boolean;
} | undefined;
export declare function starting(text: string): {
    values: Fraction[];
    span: Interval;
} | undefined;
export declare function stateNames(text: string): {
    names: string[];
    span: Interval;
} | undefined;
export declare const periodPattern: RegExp;
export declare function timeUnit(raw: string): "turn" | "step" | "period" | "year" | "day" | "month" | "week";
export declare function periods(text: string): {
    count: number | undefined;
    unit: string | undefined;
    spans: Interval[];
};
//# sourceMappingURL=exchange-read.d.ts.map