import type { Chalk, Inquiry, Part, Revise } from './types.js';
import { type Setup } from './phasor-net.js';
export type Edit = Omit<Revise, 'type' | 'target'>;
export declare function preview(s: Chalk, change: Edit): Chalk;
export declare function resolved(s: Chalk): Chalk;
export declare function continuing(q: Inquiry): boolean;
export declare function clockEdit(n: Setup, hz: number): Edit;
export declare function insert(n: Setup, e: Part, relative: string, how: 'series' | 'parallel'): Edit;
export declare function revision(q: Inquiry): Revise | undefined;
//# sourceMappingURL=phasor-revise.d.ts.map