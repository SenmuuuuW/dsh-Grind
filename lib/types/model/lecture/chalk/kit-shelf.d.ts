/**
 * 素材库：每一样都是「填上这道题的条件就能用」的半成品，按课程排。
 * 素材只写有哪几件零件、位置怎么由条件算；算和画都在 `kit-build.ts`、`kit-place.ts`，所以素材之间、素材和导师自己加的零件之间都能拼。
 */
import type { Material } from './kit-types.js';
export declare const materials: () => readonly Material[];
export declare const materialOf: (name: string) => Material | undefined;
/** 一段话里说到了哪几样素材，按先后。 */
export declare function materialsIn(texts: readonly (string | undefined)[], most?: number): Material[];
/** 一样素材怎么填，一行说完。 */
export declare function materialLine(material: Material): string;
/** 按课程排的目录，只写名字，常驻在讲课规则里。 */
export declare function shelfIndex(): string;
//# sourceMappingURL=kit-shelf.d.ts.map