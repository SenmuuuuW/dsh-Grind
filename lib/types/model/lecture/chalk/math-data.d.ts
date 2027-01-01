import type { Chalk, Part } from './types.js';
export declare const dataKinds: string[];
export interface Statistic {
    part: Part;
    value: number;
    label: string;
    note: string;
}
export interface Series {
    part: Part;
    values: number[];
    mean: number;
    median: number;
    stats: Statistic[];
    x?: number[] | undefined;
    fit?: {
        slope: number;
        offset: number;
    } | undefined;
}
export declare function average(values: number[]): number;
export declare function dataFor(scene: Chalk, zh: boolean): Series[];
//# sourceMappingURL=math-data.d.ts.map