import { type Material, type Say } from './kit-types.js';
interface Frame {
    readonly row: readonly (string | number)[];
    readonly hot: readonly number[];
    readonly done?: readonly number[];
    readonly say: string;
}
export declare function sorting(data: readonly number[], how: string, z: Say): Frame[];
export declare function meeting(data: readonly number[], target: number): {
    l: number;
    r: number;
}[];
interface Window {
    readonly l: number;
    readonly r: number;
    readonly sum: number;
    readonly best: number;
}
export declare function windows(data: readonly number[], how: string, k: number): Window[];
export declare const CODE: readonly Material[];
export {};
//# sourceMappingURL=kit-code.d.ts.map