import type { Part } from './types.js';
import { type Mass } from './chance-mass.js';
export type Mode = 'uniform' | 'weight' | 'count' | 'joint' | 'tree' | 'pair' | 'draw';
export type Operation = 'event' | 'conditional' | 'joint' | 'union' | 'independent';
export type Flag = boolean | undefined;
export interface Label {
    id: string;
    name: string;
}
export interface Atom extends Label {
    mass: Mass;
    part: string;
    row?: number;
    col?: number;
}
export interface Event extends Label {
    kind: 'row' | 'col' | 'point' | 'event';
    mask: Flag[];
}
export interface Branch extends Label {
    prior: Mass;
    rates: Mass[];
    units?: Mass[] | undefined;
}
export interface Binary {
    id: string;
    a: Label;
    b: Label;
    pa: Mass | undefined;
    pb: Mass | undefined;
    both: Mass;
    kind: 'both' | 'aGivenB' | 'bGivenA' | 'independent';
    supplied: Mass | undefined;
}
export interface Space {
    mode: Mode;
    atoms: Atom[];
    events: Event[];
    rows: Label[];
    cols: Label[];
    branches: Branch[];
    draw?: {
        id: string;
        replace: boolean;
        stock: Mass[];
        indices: number[];
        population: Mass;
    };
    pair?: Binary;
}
export declare function nameOf(p: Part): Label;
export declare function list(raw: unknown, count: number, id: string, mode?: 'count' | 'probability'): Mass[];
export declare function distinct(items: Label[]): void;
export declare const exists: (t: unknown) => t is {} | null;
export declare function oneOf(p: Part, fields: string[]): string;
//# sourceMappingURL=chance-shape.d.ts.map