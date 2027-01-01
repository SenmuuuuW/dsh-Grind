import { type Params } from './lab-kit.js';
export declare const indices: number[], outputs: number[];
export declare function convolution(p: Params): {
    x: number[];
    h: number[];
    products: number[][];
    y: number[];
    bound: number;
};
export declare function folding(p: Params, t: number): {
    goal: number;
    n: number;
    flip: number;
    slide: number;
    stage: string;
    count: number;
    terms: number[];
    sum: number;
    done: boolean;
    x: number[];
    h: number[];
    products: number[][];
    y: number[];
    bound: number;
};
export type Folding = ReturnType<typeof folding>;
export declare const indexed: (s: Folding, zh: boolean) => string;
export declare const signed: (v: number) => string;
export declare const sumOf: (a: number[]) => string;
export declare const foldsum: import("./definitions.js").LessonLab;
//# sourceMappingURL=dynamicsys-fold.d.ts.map