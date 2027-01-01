import { type Q } from './algebra-q.js';
export interface Equation {
    a: Map<string, Q>;
    b: Q;
    moved: boolean;
}
export declare function equation(raw: string): Equation;
export declare function varName(raw: string): string;
export declare function variableOrder(rows: Equation[]): string[];
export declare function rowOf(e: Equation, names: string[]): Q[];
export declare function parseRow(s: string): Q[];
/** Numeric arrays must stay homogeneous for the board schema. */
export declare function serial(row: Q[]): string[];
//# sourceMappingURL=algebra-linear.d.ts.map