import type { Inquiry, Part } from './types.js';
import type { Ask } from './exchange-input.js';
export declare const longQuestion: RegExp;
export declare function intent(raw: string): Ask;
export interface Bound {
    parts: Part[];
    example?: boolean;
    statedNames: boolean;
    givenSteps: boolean;
    column?: boolean;
}
export declare function bind(q: Inquiry): Bound;
//# sourceMappingURL=exchange-bind.d.ts.map