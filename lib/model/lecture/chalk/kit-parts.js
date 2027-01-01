/** 写素材时常用的几样小东西。 */
import { formula } from './kit-expr.js';
export const p = (kind, id, fields) => ({ kind, id, ...fields });
/** 算式里的 x 换成别的写法，好画出 f(3)、f(a+h)。 */
export const swap = (source, to, name = 'x') => source.replace(/[\p{L}_][\p{L}\p{N}_]*/gu, (one) => (one === name ? '(' + to + ')' : one));
export const fnOf = (source, name = 'x') => { const run = formula(source); return (x) => run((one) => (one === name ? x : undefined)); };
/** 坐标轴的范围取整到几档，拖的时候不会一直缩放。 */
export const roomy = (n) => [2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 40, 50, 60, 80, 100, 120, 160, 200, 250, 300, 400, 600, 800, 1000, 1500, 2500, 4000, 1e4, 1e5, 1e6].find((one) => one >= n) ?? n;
export const num = (value, min, max, label, more = {}) => ({ value, min, max, label, ...more });
//# sourceMappingURL=kit-parts.js.map