/** 画板多大：没写范围的照画上去的东西定，装不下的放大。 */
import type { Frame, Mark } from './kit-build.js';
/** 没写范围的那一边，照画上去的东西定。拖到头会大出很多的，就只照现在的。 */
export declare function fitted(frame: Frame, now: readonly Mark[], wide: readonly Mark[]): void;
/** 两张图对着看，坐标轴得一样长，不然差多少看不准。两边差得太远，合起来有一张会看不清，就各画各的。 */
export declare function shared(mine: readonly Frame[], other: readonly Frame[]): Map<string, Pick<Frame, 'x' | 'y'>>;
/** 画板装不下就放大一点：导师加的零件、学习者把条件调大了，都会画到外面去。远得离谱的多半是写错了，说清楚。 */
export declare function widened(frame: Frame, marks: readonly Mark[]): string | undefined;
//# sourceMappingURL=kit-fit.d.ts.map