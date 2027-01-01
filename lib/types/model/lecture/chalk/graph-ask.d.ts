import type { Inquiry } from './types.js';
import type { Algorithm, Display, Network, Order } from './graph-data.js';
import { type Direction, type Link } from './graph-read.js';
export declare const wantsBfs: RegExp;
export declare const wantsDfs: RegExp;
export declare const followUp: RegExp;
export declare const editing: RegExp;
export declare function pairRelation(s: string): boolean;
export declare function pairContext(q: Inquiry): boolean;
export declare function score(q: Inquiry): number;
export declare function counts(s: string): {
    n: number | undefined;
    m: number | undefined;
};
export declare function direction(s: string): Direction;
export declare function endpoints(text: string, names: string[]): {
    start: string | undefined;
    to: string | undefined;
};
export declare function task(text: string, names: string[], weighted: boolean, previous?: Network): {
    algorithm: Algorithm;
    start: string | undefined;
    to: string | undefined;
    order: Order;
    view: Display;
};
export interface ParsedGraph {
    links: Link[];
    names: string[];
    declared: string[];
    directed: Direction;
    /** Route questions are read separately from the declared stops and times. */
    query?: string | undefined;
    social?: boolean;
    error?: string | undefined;
}
export declare function parseQuestion(raw: string, previous?: Network): ParsedGraph;
//# sourceMappingURL=graph-ask.d.ts.map