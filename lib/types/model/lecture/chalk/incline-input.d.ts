import type { Inquiry, Part } from './types.js';
export interface Input {
    plane: Part;
    block: Part;
    givens: boolean;
    smooth: boolean;
    matchFriction: boolean;
    unspecified: boolean;
}
export declare function clean(text: string): string;
export declare const avoid: RegExp;
export declare function follow(q: Inquiry): boolean;
export declare function pick(q: Inquiry): {
    text: string;
    score: number;
} | undefined;
export declare function input(raw: string): Input;
//# sourceMappingURL=incline-input.d.ts.map