import type { Inquiry, Part } from './types.js';
import { type Mass } from './chance-mass.js';
import type { Operation } from './chance-shape.js';
export declare const number: string;
export declare const regex: (s: string, flags?: string) => RegExp;
export declare const numbers: (s: string) => Mass[];
export declare const clean: (s: string) => string;
export declare const escape: (s: string) => string;
export declare const split: (s: string) => string[];
export declare const parseVector: (s: string) => Mass[];
export declare function normalize(raw: string): string;
export interface Expr {
    x: string;
    y?: string | undefined;
    op: Operation;
}
export interface Formula extends Expr {
    at: number;
    end: number;
    supply: Mass | undefined;
}
export declare function expression(body: string): Expr;
export declare function formulas(raw: string): Formula[];
export declare const blank: (s: string, from: number, to: number) => string;
export declare function withoutFormulas(s: string, forms: Formula[]): string;
export declare const negated: (s: string) => boolean;
export declare const positive: (s: string) => string;
export interface Request {
    id: string;
    name: string;
}
export declare function matchName(raw: string, events: Request[]): {
    id: string;
    not: boolean;
};
export declare function askFrom(exp: Expr, events: Request[], id?: string): Part;
export declare const namedRows: (names: string[], table: Mass[][], probability: boolean) => Part[];
export declare const namedCols: (cols: string[]) => Part[];
export declare const requests: (parts: Part[]) => {
    name: string;
    id: string;
}[];
export interface Material {
    parts: Part[];
    example?: boolean;
    intro?: string;
}
export declare const excluded: RegExp;
export declare const topic: RegExp;
export declare const change: RegExp;
export declare function score(q: Inquiry): 2 | 0 | 4;
//# sourceMappingURL=chance-read.d.ts.map