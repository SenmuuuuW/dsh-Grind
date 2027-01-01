import { type Moment } from './lab-kit.js';
/** 播放进度沿自变量扫过一组独立的条件，不把横轴解释成反应时间。 */
export declare const span = 6;
export type Crossing = [key: string, zh: string, en: string, value: number];
export declare function sweep(target: number, t: number, points?: Crossing[]): number;
export declare function stations(target: number, points?: Crossing[], initial?: string[]): Moment[];
export declare const signed: (n: number, d?: number) => string;
/** 在小量和饱和端保留非零尾项的含义。 */
export declare function share(fraction: number, d?: number): string;
//# sourceMappingURL=biomol-curve.d.ts.map