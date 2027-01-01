import type { Part } from './types.js';
export type Unit = 'Ω' | 'V' | 'A' | 'F' | 's';
export interface Given {
    value: number;
    unit: Unit;
    start: number;
    end: number;
    left: string;
    right: string;
    id?: string | undefined;
    symmetric: boolean;
}
export declare function clean(text: string): string;
export declare function givens(text: string): Given[];
export declare function listRs(g: Given[]): {
    id: string;
    kind: string;
    value: number;
}[];
export declare function resistance(value: number, id: string, a: string, b: string): Part;
export declare function supplyPart(value: number, id?: string, a?: string, b?: string): Part;
export declare function connected(g: Given[]): Part[] | undefined;
/** A resistor named by an already supplied value in the question is a
 * reference to that part. It must not create another resistor. */
export declare function withoutReferences(all: Given[]): Given[];
//# sourceMappingURL=circuit-values.d.ts.map