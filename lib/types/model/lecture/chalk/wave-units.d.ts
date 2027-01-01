export declare const tau: number;
export declare const units: Map<string, number>;
export declare const say: (zh: boolean) => (cn: string, en: string) => string;
export declare function bad(message: string): never;
export declare function why(e: unknown): string;
export declare const finite: (x: unknown) => x is number;
export declare function numberIn(x: unknown, key: string, a: number, b: number): number;
export declare function match(a: number, b: number, tolerance?: number): boolean;
export declare const clamp: (x: number, a: number, b: number) => number;
export declare const num: (x: number, d?: number) => string;
export declare const wrap: (turn: number) => number;
export declare const signed: (turn: number) => number;
export declare function scaled(x: number, unit: string, d?: number): string;
export declare function length(x: number, d?: number): string;
export declare const seconds: (x: number, d?: number) => string;
export declare const freq: (x: number, d?: number) => string;
export declare const factor: (unit: string) => number;
export declare const axisUnit: (unit: string, zh: boolean) => string;
export declare const yValue: (y: number, unit: string, zh: boolean, d?: number) => string;
export declare function zeroRoundoff(x: number, scale: number): number;
/** Keep exact quadrant values. Else retain the phase of even a minute displacement. */
export declare function unitVector(turn: number): {
    u: number;
    v: number;
};
//# sourceMappingURL=wave-units.d.ts.map