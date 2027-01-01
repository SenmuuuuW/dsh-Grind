import type { Part } from './types.js';
export declare function basisOf(s: string): "actual" | "biochemical" | "standard";
export declare function convertEnergy(s: string, source: string): number;
export declare function readEnergy(source: string, zh: boolean): {
    parts: Part[];
    example?: boolean;
};
//# sourceMappingURL=matter-read-energy.d.ts.map