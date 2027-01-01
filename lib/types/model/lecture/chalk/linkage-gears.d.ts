import type { Part } from './types.js';
import { type Datum, type Drive, type Words } from './linkage-words.js';
export declare const isTeeth: (n: Datum) => boolean;
export declare function gearName(i: number, avoid: Set<string>): string;
export declare function identifier(n: Datum): string | undefined;
/** Gear count and pitch size are distinct. Tooth counts alone determine speed
 * ratios but never imply millimetres. A named shared shaft starts another plane. */
export declare function gears(w: Words, drive: Drive): Part[];
//# sourceMappingURL=linkage-gears.d.ts.map