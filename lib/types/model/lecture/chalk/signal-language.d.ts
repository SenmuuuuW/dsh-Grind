import type { Part } from './types.js';
export interface Build {
    title: string;
    intro: string;
    guide: string;
    parts: Part[];
    target: string;
    example: boolean;
    /** Where to inspect, and where to move next. */
    at?: number | undefined;
    then?: number | undefined;
    guess?: boolean | undefined;
    /** An explicit learner conjecture, never a supplied input sample. */
    proposed?: number | undefined;
}
export declare function normal(text: string): string;
export declare function axis(steps: number, dt?: number): Part;
export declare const pair: (zh: boolean) => (a: string, b: string) => string;
export declare const numeric: string;
export declare const unitHz: string;
export declare const unitTime: string;
export declare function scale(s?: string, missing?: number): number;
export declare function unitValues(text: string, unit: string): number[];
export declare function pickOnly<T>(vals: T[], what: string): T | undefined;
export declare function rejectNumbers(value: string): void;
export declare function positive(x: number | undefined, what: string): number;
export declare function numbers(text: string): number[];
export declare function examplePrefix(zh: boolean, example: boolean): "" | "举个例子。" | "For example, ";
export declare function uniqueId(parts: Part[], name: string): string;
//# sourceMappingURL=signal-language.d.ts.map