import type { Material } from './chance-read.js';
type Named = {
    name: string;
    id: string;
};
export declare const withoutGuess: (s: string) => string;
export declare const countWords: (s: string) => string;
export declare function countCue(text: string): boolean;
export declare function askedCounts(text: string, rows: Named[], cols: Named[]): {
    target: string;
    given: string;
} | undefined;
export declare function countMaterial(text: string, zh: boolean): Material | undefined;
export {};
//# sourceMappingURL=chance-count.d.ts.map