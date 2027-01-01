/**
 * 公式里的记号各念什么。漏掉一个，配音就悄悄跳过它：`\neg p` 念成「p」，意思正好反了。
 * 新加记号写在这里，怎么连成话在 `aloud.ts`。
 */
/** 每个记号 [中文, 英文]。 */
export type Pair = readonly [string, string];
type Table = Readonly<Record<string, Pair>>;
export declare const RELATIONS: Table;
export declare const OPERATORS: Table;
export declare const SIGNS: Readonly<Record<string, {
    readonly one: Pair;
    readonly two: Pair;
}>>;
export declare const NAMES: Table;
/** 箭头朝上朝下：化学里是气体、沉淀，别处是增大、减小。 */
export declare const ARROWS: Readonly<Record<string, readonly [Pair, Pair]>>;
export declare const GREEK: RegExp;
export declare const FUNCTIONS: Readonly<Record<string, string>>;
/** 取最大、取最小这一类，底下写着对谁取。 */
export declare const EXTREMES: Table;
/** 念成「… 的行列式」：后面跟着的那一个先念。 */
export declare const MEASURES: Table;
/** 上下写着范围的大记号。积分另外说。 */
export declare const SUMS: Table;
/** 积分：不写范围时、底下只写了一块地方时怎么说。 */
export declare const INTEGRALS: Readonly<Record<string, readonly [Pair, Pair]>>;
export declare const LIMITS: Table;
export declare const DOTS: Set<string>;
/** 只改样子、不改意思的包装，念里面的就行。 */
export declare const WRAPPERS: RegExp;
/** 里面的东西看不见，也不念。 */
export declare const UNSEEN: RegExp;
/** 头上的记号。不念出来，样本均值 X̄ 就成了 X。 */
export declare const CAPS: Table;
export declare const OPENERS: Readonly<Record<string, string>>;
/** 同一个记号的别的写法，念的时候当成右边那个。 */
export declare const ALIASES: Readonly<Record<string, string>>;
/** 直接打出来的记号，换成公式里的写法。`typed.ts` 用；没换成公式、剩在话里的，念 `leftover` 给的字。 */
export declare const TYPED: Readonly<Record<string, string>>;
/** 最后一道：话里还剩着的记号，不能原样交给语音去猜。 */
export declare const leftover: (text: string, zh: boolean) => string;
export {};
//# sourceMappingURL=signs.d.ts.map