import type { Inquiry, Part } from './types.js';
export declare const curveCue: RegExp;
export declare const enclosing: RegExp;
export declare const xAxis: RegExp;
export declare const regionCue: (s: string) => boolean;
export interface Found {
    id: string;
    fn: string;
}
export declare function givenNames(s: string): Map<string, number>;
export declare function cleanMath(s: string): string;
export declare function readFn(str: string): string | undefined;
export declare const marks: (s: string) => {
    derivative: boolean;
    secant: boolean;
    cross: boolean;
    integral: boolean;
    unsigned: boolean;
    slices: boolean;
};
export declare const unbound: (s: string) => boolean;
export declare function equations(raw: string): Found[];
export declare function interval(s: string): [number, number] | undefined;
export declare const atX: (s: string) => number | undefined;
export declare const numberAfter: (s: string, key: RegExp) => number | undefined;
export declare const ranges: (fs: Found[], vars: Map<string, number>, range?: [number, number], x?: number) => Part[];
export declare const shown: (fs: Found[]) => string;
export declare function givenText(q: Inquiry): string;
//# sourceMappingURL=math-function-read.d.ts.map