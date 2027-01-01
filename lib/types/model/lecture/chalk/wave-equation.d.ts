import type { Part } from './types.js';
export declare function clean(text: string): string;
export declare const number: string;
export declare const scalar: string;
export declare const distance: string;
export declare function unitOf(raw: string): "cm" | "m" | "μm" | "mm" | "nm";
export declare function amount(raw: string): number;
export interface Equation {
    part: Part;
    unit: string | undefined;
}
export declare function equations(text: string): {
    rest: string;
    parts: Part[];
    unit: undefined;
} | {
    parts: {
        id: string;
        amplitude: number;
        kind: string;
    }[];
    unit: string;
    rest: string;
};
export declare function equalInput(a: number, b: number): boolean;
//# sourceMappingURL=wave-equation.d.ts.map