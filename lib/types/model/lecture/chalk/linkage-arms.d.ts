import type { Part } from './types.js';
import { type Drive, type Words } from './linkage-words.js';
export declare function lengths(w: Words, four: boolean): {
    radius: number | undefined;
    rod: number | undefined;
    rocker: number | undefined;
    ground: number | undefined;
};
export declare function railData(w: Words): {
    angle: number | undefined;
    offset: number | undefined;
};
export declare function probe(w: Words, a: string, b: string, id?: string): Part;
/** One rotating pin may be attached to a gear shaft. Intersections and traces
 * below it remain the same operations in a stand-alone or compound mechanism. */
export declare function arms(w: Words, drive: Drive, gears?: Part[]): Part[];
//# sourceMappingURL=linkage-arms.d.ts.map