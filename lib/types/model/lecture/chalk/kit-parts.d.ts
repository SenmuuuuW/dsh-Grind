import type { Input } from './kit-types.js';
import type { Field, Part } from './types.js';
export declare const p: (kind: string, id: string, fields: Record<string, Field | undefined>) => Part;
/** 算式里的 x 换成别的写法，好画出 f(3)、f(a+h)。 */
export declare const swap: (source: string, to: string, name?: string) => string;
export declare const fnOf: (source: string, name?: string) => (x: number) => number;
/** 坐标轴的范围取整到几档，拖的时候不会一直缩放。 */
export declare const roomy: (n: number) => number;
export declare const num: (value: number, min: number, max: number, label: readonly [string, string], more?: Partial<Input>) => Input;
//# sourceMappingURL=kit-parts.d.ts.map