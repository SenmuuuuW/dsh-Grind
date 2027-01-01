/** 最后一步：全角的换回来，中间空开。 */
export declare const spelled: (text: string) => string;
/** 整条公式是不是在写化学反应：两边都是化学式，中间有箭头。 */
export declare const isReaction: (tex: string) => boolean;
/** `\mathrm{Na^+}`、`\text{H}_2\text{SO}_4` 里的元素换成全角。`\mathrm{Var}`、`\mathrm{N}`（牛）不动。 */
export declare function chemical(source: string, zh: boolean): string;
export declare const chemicalWords: (text: string, zh: boolean) => string;
/** `^{14}_{6}C`：课上念「碳 14」。`^1_0n` 是中子，`^0_{-1}e` 是电子。 */
export declare function isotopes(tex: string, zh: boolean): string;
/** `1s^2 2s^2 2p^6`：电子排布，不是平方。 */
export declare const orbitals: (tex: string, zh: boolean) => string;
/** `(1011)_2` 是二进制的 1011，一位一位念，不是一千零一十一。 */
export declare const radixes: (tex: string, zh: boolean) => string;
/** `0.\dot{3}`、`0.\overline{12}`：循环小数。 */
export declare const recurring: (tex: string, zh: boolean) => string;
//# sourceMappingURL=chem.d.ts.map