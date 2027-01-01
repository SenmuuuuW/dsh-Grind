/** Bind one ideal, resistively fed inverting amplifier. "The non-inverting
 * input is grounded" describes a pin, not a non-inverting amplifier. */
import { type Given } from './circuit-values.js';
export declare const ampText: (s: string) => string;
export declare function inverseTopic(raw: string): boolean;
export declare function wrongPins(s: string): boolean;
export declare function role(x: Given): "input" | "feedback" | "conflict" | undefined;
export declare function bindAmp(raw: string, zh: boolean): {
    vin: Given;
    rin: Given;
    rf: Given;
    low: number | undefined;
    high: number | undefined;
};
export declare function inputChange(raw: string): Given | undefined;
//# sourceMappingURL=circuit-amplifier-text.d.ts.map