import type { Part } from './types.js';
import { type Mass } from './chance-mass.js';
import { type Formula } from './chance-read.js';
export declare function binarySources(source: string, evidence: string, p: Mass, yes: Mass, no: Mass, zh: boolean): Part[];
export declare function symbolic(raw: string, forms: Formula[], zh: boolean): {
    parts: Part[];
} | undefined;
//# sourceMappingURL=chance-symbol.d.ts.map