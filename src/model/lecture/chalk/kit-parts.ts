/** 写素材时常用的几样小东西。 */
import { formula } from './kit-expr.js'
import type { Input } from './kit-types.js'
import type { Field, Part } from './types.js'

export const p = (kind: string, id: string, fields: Record<string, Field | undefined>): Part => ({ kind, id, ...fields })
/** 算式里的 x 换成别的写法，好画出 f(3)、f(a+h)。 */
export const swap = (source: string, to: string, name = 'x'): string => source.replace(/[\p{L}_][\p{L}\p{N}_]*/gu, (one) => (one === name ? '(' + to + ')' : one))
export const fnOf = (source: string, name = 'x') => { const run = formula(source); return (x: number): number => run((one) => (one === name ? x : undefined)) }
/** 坐标轴的范围取整到几档，拖的时候不会一直缩放。 */
export const roomy = (n: number): number => [2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25, 30, 40, 50, 60, 80, 100, 120, 160, 200, 250, 300, 400, 600, 800, 1000, 1500, 2500, 4000, 1e4, 1e5, 1e6].find((one) => one >= n) ?? n
export const num = (value: number, min: number, max: number, label: readonly [string, string], more: Partial<Input> = {}): Input => ({ value, min, max, label, ...more })
