import type { Part } from './types.js';
import { type Given, type Literal, type Terminals } from './phasor-text.js';
export declare const serial: RegExp;
export declare const parallel: RegExp;
export declare function available(used: string[], prefix: string): string;
export declare function nextNode(nodes: string[]): string;
export declare function assignNames(items: Literal[]): string[];
export declare function physicalValue(r: Literal, hz?: number): number;
export declare function part(r: Literal, id: string, hz?: number): Part;
type Tree = Part | {
    mode: 'series' | 'parallel';
    members: Tree[];
};
type Mode = 'series' | 'parallel';
export declare function connect(t: Tree, ends: Terminals, used: string[]): void;
export declare function rewire(loads: Part[], ends: Terminals, mode: Mode): void;
export declare function wiring(g: Given, normalize: boolean): Part[];
export declare function named(text: string, parts: Part[]): Part[];
export {};
//# sourceMappingURL=phasor-wire.d.ts.map