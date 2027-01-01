import type { Chalk, Study } from './types.js';
import { type Frame, type Ramp, type State } from './incline-model.js';
export declare const label: (s: State, zh: boolean) => "静止" | "At rest" | "Downhill" | "上滑" | "Uphill" | "下滑";
export declare function acceleration(r: Ramp, coefficient: number): string;
export declare function force(r: Ramp, weight: number, precision?: number): string;
/** Do not round two distinct values to the same number at the holding boundary. */
export declare function holding(r: Ramp): {
    need: string;
    cap: string;
};
export declare function geometry(r: Ramp): string;
export declare function inputLine(r: Ramp, zh: boolean): string;
export declare function phase(f: Frame, zh: boolean): string;
export declare function speed(f: Frame, zh: boolean): string;
export declare function frictionTitle(f: Frame, zh: boolean): string;
export declare function threshold(r: Ramp, zh: boolean): string;
export declare function caption(f: Frame, zh: boolean): string;
export declare function frictionReading(f: Frame, zh: boolean): string;
export declare function study(scene: Chalk, zh: boolean): Study;
//# sourceMappingURL=incline-report.d.ts.map