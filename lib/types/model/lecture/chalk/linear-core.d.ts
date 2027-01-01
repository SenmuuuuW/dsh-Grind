/** Same arrival identity for both lanes, even when their labels repeat.
 * Sedgewick & Wayne, Algorithms §1.3. Unlike the five-item lanes lab, the
 * event stream can interleave arbitrary arrivals, removals and inspections.
 * https://algs4.cs.princeton.edu/code/javadoc/edu/princeton/cs/algs4/Stack.html
 * https://algs4.cs.princeton.edu/code/javadoc/edu/princeton/cs/algs4/Queue.html
 */
import type { Chalk, Part, Revise, Study } from './types.js';
export type Mode = 'both' | 'stack' | 'queue';
export type Operation = {
    kind: 'put';
    value: string | number;
} | {
    kind: 'take' | 'peek';
};
export type Entry = {
    id: string;
    no: number;
    text: string;
};
export interface Lane {
    kind: 'stack' | 'queue';
    items: Entry[];
    removed: Entry[];
    result?: Entry | undefined;
}
export interface Frame {
    at: number;
    event: Part | undefined;
    lanes: Lane[];
    order: Entry[];
}
export declare const limit = 79;
export declare function validValue(v: unknown): v is string | number;
export declare function check(scene: Chalk): string[];
/** Read only the requested prefix. No lookup of the next item on an idle frame. */
export declare function frame(scene: Chalk, hidden?: boolean): Frame;
export declare function explain(f: Frame, zh: boolean): string;
export declare const itemLabel: (item: Entry) => string;
export declare function study(scene: Chalk, zh: boolean): Study;
export declare function create(ops: Operation[], used?: Part[]): Part[];
/** Insert immediately after the visible step, leaving later events in their original order. */
export declare function insert(scene: Chalk, ops: Operation[]): Revise;
/** Swap arrival positions without touching the times of removals or any bound values. */
export declare function swap(scene: Chalk, a: string, b: string): Revise | undefined;
//# sourceMappingURL=linear-core.d.ts.map