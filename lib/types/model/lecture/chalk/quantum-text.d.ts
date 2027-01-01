import type { Part } from './types.js';
export interface Lesson {
    parts: Part[];
    target: string;
    title: string;
    intro: string;
    example: boolean;
    guess?: boolean | undefined;
    /** The implicit zero of energy is a choice, not an assertion about an absolute value. */
    relative?: boolean | undefined;
}
export declare function normal(s: string): string;
export declare const numeric: string;
export declare const equals: string;
export declare const ordinal: (s: string) => number;
export declare function reject(value: string): void;
export declare function fresh(parts: Part[], prefix: string): string;
export declare function equal(a: number, b: number): boolean;
//# sourceMappingURL=quantum-text.d.ts.map