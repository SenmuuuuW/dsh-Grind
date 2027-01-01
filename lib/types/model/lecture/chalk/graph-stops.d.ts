/** A spoken stop pair has a verb, direction and possibly a cost. Unlike an
 * endpoint question it asserts a connection. Never interpret a free fragment
 * of prose as either the stop's name or the number on an edge. */
import type { Direction, Link } from './graph-read.js';
export declare const routeText: (s: string) => string;
export declare const routeUnit: string;
export declare function orientation(s: string): Direction;
export declare function stopName(s: string): string | undefined;
export declare function quotedStops(list: string): string[] | undefined;
/** Remove the *whole* suffix. In particular the 2 in 航站楼T2 is not a weight. */
export declare function costTail(raw: string): {
    body: string;
    values: number[];
};
export type Segment = {
    links: Link[];
    root: string;
    last: string;
};
export declare function segment(raw: string, source: string | undefined, global: Direction, at: number): Segment | undefined;
//# sourceMappingURL=graph-stops.d.ts.map