import { type Pair } from './signs.js';
export type Kind = 'num' | 'ratio' | 'var' | 'sign' | 'op' | 'rel' | 'comma' | 'group' | 'square' | 'big' | 'func' | 'text' | 'dots';
/** `tail`：要等后面的念完才说的，像「的极限」。`open`、`shut`：两边是什么括号。`fence`：`‖x‖` 这类，里面的。`within`：带次方的括号，里面原来有什么。 */
export interface Item {
    readonly kind: Kind;
    readonly say: string;
    readonly items?: readonly Item[];
    readonly tail?: string;
    readonly open?: string;
    readonly shut?: string;
    readonly fence?: string;
    readonly within?: readonly Item[];
}
export declare const isCapital: (say: string) => boolean;
/** 里面有加减、等号这些，单念会和外面混在一起。 */
export declare const mixed: (items: readonly Item[]) => boolean;
/** 单独一个数、一个字母（可以带负号）。 */
export declare const simple: (items: readonly Item[]) => boolean;
/** `f(x)`、`f'(x)`：括号里的是自变量。 */
export declare const callable: (item: Item | undefined) => boolean;
/** 里面有「给定」的那一竖。 */
export declare const given: (items: readonly Item[]) => boolean;
/** 里面有一个分数，听不出括号管到哪。`(1/2)^2` 听得懂，不用说。 */
export declare const heavy: (items: readonly Item[]) => boolean;
/** `n(n-1)`、`np(1-p)` 是相乘，`f(x+1)`、`x(t-1)` 是函数。 */
export declare const multiplied: (before: Item | undefined, inside: readonly Item[]) => boolean;
/** `2(x + 1)`、`\frac13(-3)`：中间省掉的是乘号。字母后面的说不准，可能是函数。 */
export declare const times: (item: Item | undefined) => boolean;
/** 括号前面省掉的「乘」要说出来：`4.5(x-2)^2`、`a(x-h)^2`、`\frac13(-3)`。向量 `(3,2)+(-1,4)` 两头停一下，不然听成 2 加负 1。 */
export declare function joined({ kind, open, items: inside, within }: Item, before: Item | undefined, next: Item | undefined, say: string, zh: boolean): string;
/** 「2t」念「二 t」。写成 2 t，配音会当成两吨。 */
export declare function inChinese(value: string): string;
export declare const tidy: (text: string) => string;
interface Around {
    readonly zh: boolean;
    readonly about: string;
    readonly next: string | undefined;
    readonly read: (tex: string) => string;
}
/** `say` 的 `high` 次方。转置、逆、几阶导数这些写在上标里，都不是次方。 */
export declare function powerOf(base: Item, say: string, high: string, { zh, about, next, read }: Around): string;
/** 一对竖线：数是绝对值，向量和复数是模，矩阵是行列式，集合是有几个元素。 */
export declare function sizeOf(inner: string, items: readonly Item[], first: string, tokens: readonly string[], zh: boolean, about: string): string;
/** `(0, 1]` 是区间，`(0, 1)` 有时是点的坐标：看它跟在什么后面。 */
export declare function intervalOf({ kind, items, open, shut, say }: Item, before: Item | undefined, zh: boolean, about: string): string | undefined;
/** 箭头上面写着字的是什么意思。`raw`：上面原样写的，`label`：念出来的。 */
export declare function arrowOf(token: string, raw: string, label: string, zh: boolean): string;
/** 一行一行怎么连：矩阵报第几行，分段函数说「当…时」。 */
export declare function rowsOf(name: string, rows: readonly (readonly string[])[], zh: boolean, tokens: readonly string[]): string;
/** 求和、连乘、积分、极限：先说范围。 */
export declare function bigOf(token: string, low: string, high: string, zh: boolean): {
    say: string;
    tail?: string;
};
/** 头上盖着一横、一个尖的，见 `aloud.ts` 的 `capped`。 */
export declare function coverOf(say: string, items: readonly Item[], cap: string, token: string, written: string, zh: boolean, about: string): string;
/** 「A 的行列式」「X 和 Y 的协方差」「给定 T 时 X 的条件期望」。`inner`：量的是什么。 */
export declare function measureOf(inner: string, items: readonly Item[], name: Pair, zh: boolean): string;
/** `\\sim` 有好几个意思，看两头是什么：`1 \\sim 3` 是范围，`X \\sim N(0, 1)` 是服从。 */
export declare function similarOf(before: string | undefined, after: string | undefined, next: string | undefined, about: string): Pair;
/** 矩阵里的 `a_{12}` 是第一行第二列，一位一位念，不是「a 十二」。 */
export declare const placesOf: (low: string, zh: boolean, about: string) => string;
export {};
//# sourceMappingURL=phrase.d.ts.map