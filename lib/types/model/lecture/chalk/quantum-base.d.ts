import type { Chalk, Part } from './types.js';
export declare const pair: (zh: boolean) => (a: string, b: string) => string;
export declare const fmt: (x: number, sig?: number) => string;
export declare function percent(p: number, decimals?: number, strict?: boolean): string;
export declare function invalid(s: string): never;
export declare function num(p: Part, key: string, d?: number): number;
export declare function limit(p: Part, key: string, min: number, max: number, d?: number, integer?: boolean): number;
export declare function word(p: Part, key: string, choices: readonly string[], d?: string): string;
export declare function checkParts(s: Chalk, fields: Record<string, string>): void;
export declare function frame(s: Chalk, end: number): number;
export declare const boltzmann = 1.380649e-23, charge = 1.602176634e-19, planck = 6.62607015e-34;
/** E/k_B in kelvin per listed unit. ε uses reduced variables E/ε and k_B T/ε. */
export declare const units: Map<string, number>;
export declare function energyLabel(unit: string): string;
export declare function thermalLabel(unit: string, t: number): string;
export declare function energy(x: number, u: string, mean?: boolean): string;
//# sourceMappingURL=quantum-base.d.ts.map