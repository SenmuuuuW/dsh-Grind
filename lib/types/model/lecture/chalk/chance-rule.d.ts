import type { Part } from './types.js';
import type { Event, Space } from './chance-shape.js';
/** A closed set of comparisons on the 1-based position of a point, row or column. */
declare const axes: readonly ["single", "first", "second", "sum", "one", "either", "both", "pair"];
declare const tests: readonly ["eq", "gt", "lt", "ge", "le", "even", "odd", "prime", "same", "different"];
export type Axis = typeof axes[number];
export type Test = typeof tests[number];
export interface Rule {
    axis: Axis;
    test: Test;
    cut: number;
}
export declare const quantitative: (test: string) => boolean;
export declare function parseRule(part: Part): Rule;
export declare function axisTitle(axis: Axis, zh: boolean): string;
export declare function comparison(test: Test, zh: boolean): string;
export declare function ruleMask(rule: Rule, x: number, y: number): boolean;
export declare function ordinalEvent(p: Part, s: Space): Event;
export {};
//# sourceMappingURL=chance-rule.d.ts.map