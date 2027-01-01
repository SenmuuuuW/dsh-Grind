import type { Pt } from './kit-build.js';
import type { Box, Panel, Sheet, Written } from './kit-place.js';
/** 写给人看的字：`x^2`、`v_0` 排成上下标，`$…$` 拆掉。 */
export declare const wording: (text: string) => string;
export declare const widthOf: (text: string, size: number) => number;
export declare const hit: (a: Box, b: Box) => number;
/** 字压在几处线上。 */
export declare const crossed: (ink: readonly Pt[], box: Box) => number;
export declare function head(tip: Pt, way: number, size?: number): string;
/** 两根轴从哪儿画到哪儿。 */
export declare function spine({ frame, px, x, y, w, h }: Panel): [Pt[], Pt[]];
export declare function axes({ frame, px, x, y, w, h }: Panel, texts: readonly Written[], solid: readonly Box[], ink: readonly Pt[]): Sheet[];
//# sourceMappingURL=kit-axes.d.ts.map