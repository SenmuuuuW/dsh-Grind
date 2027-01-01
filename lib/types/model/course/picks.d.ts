/** 小测里选了哪几项、对的是哪几项：单选题是一个序号，多选题是一组从小到大的序号，都从 0 数起。 */
export type Picked = number | number[];
export declare const isMulti: (right: Picked | undefined) => right is number[];
export declare const picks: (picked: Picked | null | undefined, index: number) => boolean;
/** 多选题要一项不多、一项不少才算对。 */
export declare function isRight(chosen: Picked | null | undefined, right: Picked | undefined): boolean;
/** 选的都对，只是没选全。 */
export declare const isPartly: (chosen: Picked | null | undefined, right: Picked | undefined) => boolean;
/** 交上来的和这道题对得上：单选题交一个，多选题交一组不重样的。 */
export declare function fits(chosen: Picked | null, { options, right }: {
    readonly options: readonly string[];
    readonly right: Picked;
}): boolean;
/** 换一套序号，比如选项打乱过。一组的重新从小到大排。 */
export declare const moved: (picked: Picked, to: (index: number) => number) => Picked;
/** 选项的原文。选了几项的连成一句。 */
export declare function textOf(options: readonly string[], picked: Picked | null | undefined): string;
//# sourceMappingURL=picks.d.ts.map