import type { BraceAction, DeriveAction, TermAction, VersusAction } from './types.js';
export type BitsAction = DeriveAction | TermAction | BraceAction | VersusAction;
/** `key`：画面上那一块的 `data-m`。 */
export interface Bit {
    readonly key: string;
    readonly text: string;
}
export declare const hasBits: (action: {
    readonly type: string;
}) => action is BitsAction;
export declare function bitsOf(action: BitsAction): Bit[];
/** 比字的时候只看字：空白、大小写、记号不算，公式按画出来的样子比（`x^2` 和 x² 是一回事）。 */
export declare const flat: (text: string) => string;
/** 定义末尾又写了一遍底下那条公式（「……累加，即 V=…」）：同一条公式不挨着看两遍，留底下排好的那条。 */
export declare function defOf({ def, tex }: {
    readonly def: string;
    readonly tex?: string | undefined;
}): string;
/** 术语卡和课后笔记上真正写出来的：同一条公式、同一个记号都只写一遍。 */
export declare function written(one: {
    readonly def: string;
    readonly tex?: string | undefined;
}): {
    readonly def: string;
    readonly tex?: string | undefined;
};
/** 这几个字在哪一块上。有一块正好就是它，就用那一块。 */
export declare function bitWith(action: BitsAction, snippet: string): string | undefined;
//# sourceMappingURL=bits.d.ts.map