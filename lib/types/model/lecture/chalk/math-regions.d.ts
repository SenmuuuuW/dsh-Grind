import type { Polynomial } from './math-polynomial.js';
import type { Formula } from './math-expression.js';
import type { Curve, Operation } from './math-curves.js';
import type { Part } from './types.js';
export declare const gapOf: (f: Formula, g?: Formula) => Polynomial | undefined;
export type Section = {
    a: number;
    b: number;
    above: boolean;
    signed: number;
    area: number;
};
export type Region = {
    roots: number[];
    sections: Section[];
    shown: number;
    total: boolean;
    from?: number | undefined;
    to?: number | undefined;
    area?: number | undefined;
    net?: number | undefined;
    same: boolean;
    auto: boolean;
    direction: number;
    contact?: boolean | undefined;
    approach?: {
        x: number;
        distance: number;
        lo: number;
        hi: number;
    } | undefined;
};
export declare const letter: (i: number) => string;
export declare function boundName(x: number, r: Region): string;
/** Split at every distinct root, even a contact without a change of order.
 * A geometric area adds vertical distances. An integral follows its limits.
 * https://openstax.org/books/calculus-volume-1/pages/6-1-areas-between-curves */
export declare function divide(gap: Polynomial, limits?: [number, number], stage?: number): Region;
export declare function regionText(r: Region, zh: boolean): string;
export declare function sectionText(r: Region, i: number, f: string, g: string, zh: boolean, offset?: number): string;
export declare function regionMark(p: Part, f: Curve, g: Curve | undefined, zh: boolean, offset?: number): Operation;
export declare function sampleStrip(r: Region, p: Part, f: Curve, g?: Curve): {
    x: number;
    y1: number;
    y2: number;
    distance: number;
    section: Section;
} | undefined;
/** A viewing window only. Changing a coefficient always recomputes the intersections.
 * In particular the left and right edges of the drawing never serve as limits. */
export declare function windowFor(xs: number[], fallback?: [number, number]): [number, number];
export declare function fitRegions(ops: Operation[]): void;
//# sourceMappingURL=math-regions.d.ts.map