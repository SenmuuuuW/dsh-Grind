type Fields = Record<string, unknown>;
/** 编号写成了「周一」「1a」：换成一个合格的。同样的字永远换成同一个，后面再提到也对得上。 */
export declare function idFor(text: string): string;
/** 嘴上问的和板上写的不是同一句，选项只答得上嘴上那句：板上换成嘴上那句。 */
export declare function mendQuestion(step: Fields): Fields;
export declare function mendPour(steps: readonly unknown[]): readonly unknown[];
export declare function mendAction(raw: unknown): unknown;
export {};
//# sourceMappingURL=mend.d.ts.map