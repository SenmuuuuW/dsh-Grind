/**
 * 说到有形状的东西（怎么接的线、往哪边的力、哪一枝哪一杈），学习者眼前有没有那样东西。
 * 表格、对照和几行字说得清有几条支路，说不清它们怎么接在一起，不算。换了一道题，图也得换成那一道的。
 *
 * 只看得出「像是该有」，所以只问导师一次；它觉得不用，原样再送一次就行。
 */
import type { Element } from './check.js';
import type { SegmentKind, Step } from './types.js';
interface Shape {
    readonly what: string;
    readonly words: RegExp;
    readonly with: string;
}
/** 一道题说的是哪种有形状的东西：同一题里说到两样才算。 */
export declare const shapesIn: (text: string) => Pick<Shape, "what" | "with"> | undefined;
/** 这一段少的是哪种图。不少就是 undefined。回答多半指着板上已经有的图，只管里面新举的那一个。 */
export declare function unpictured({ kind, steps, onBoard }: {
    readonly kind: SegmentKind;
    readonly steps: readonly Step[];
    readonly onBoard: ReadonlyMap<string, Element>;
}): string | undefined;
export {};
//# sourceMappingURL=pictured.d.ts.map