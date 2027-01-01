import type { Part } from './types.js';
import { type Body } from './solid-space.js';
import { Reading } from './solid-words.js';
export declare function makeHole(r: Reading, s: string, of: string, id?: string): Part;
export declare function shaft(r: Reading, s: string, base: Part, id?: string): Part;
export declare function stack(r: Reading, s: string, base: string, id?: string): Part;
/** A longitudinal cut of a circular shaft has no preferred azimuth unless
 * the wording fixes a normal. A specified normal parallel to the axis is
 * a transverse cut, unlike a *plane* parallel to the axis. */
export declare function axisSection(s: string): boolean;
export declare function makePlane(r: Reading, s: string, b: Body, id?: string, existing?: Part): Part;
export declare function parse(r: Reading): Part[];
//# sourceMappingURL=solid-parse.d.ts.map