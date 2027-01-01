/**
 * 这一段讲的东西素材库里画得出来，学习者眼前却一张图也没有：说清楚是哪一步、哪一样、怎么填。
 *
 * 课本的页、式子、表格和名词卡都不算图：看着一页书上的方程，看不见它在说什么形状。
 */
import type { Element } from './check.js';
import type { Material } from './chalk/kit-types.js';
import type { SegmentKind, Step } from './types.js';
export declare const isDrawing: (type: string) => boolean;
export declare const drawingsOn: (onBoard: ReadonlyMap<string, Element>) => string[];
/** 这一段里画了东西没有，接着旧图往下画也算。`boxes` 为假时，方框流程图和小场景不算：它们常常只是把词框起来。 */
export declare function drawsHere(steps: readonly Step[], onBoard: ReadonlyMap<string, Element>, boxes?: boolean): boolean;
/** 拿点和线的图去画二叉树：那种图不分左右，话里说的左孩子，图上可能站在右边。 */
export declare function sideless({ title, steps, onBoard }: {
    readonly title: string;
    readonly steps: readonly Step[];
    readonly onBoard: ReadonlyMap<string, Element>;
}): string | undefined;
/** 图画得出来的东西又拿表格抄一遍，图却还停在老样子：他两边看，对不上。 */
export declare function retold({ steps, onBoard }: {
    readonly steps: readonly Step[];
    readonly onBoard: ReadonlyMap<string, Element>;
}): string | undefined;
export interface Undrawn {
    readonly step: number;
    readonly material: Material;
    readonly message: string;
}
/** 标题就在说它，或者有两步在说它，才是这一段的正事；顺口提一句的不算。 */
export declare function undrawnMaterial({ kind, title, steps, onBoard, topic }: {
    readonly kind: SegmentKind;
    readonly title: string;
    readonly steps: readonly Step[];
    readonly onBoard: ReadonlyMap<string, Element>;
    /** 整节课的题目。板上还一张图都没有时，按它也能想起该画哪一样，不用等导师说出专业词。 */
    readonly topic?: string | undefined;
}): Undrawn | undefined;
//# sourceMappingURL=undrawn.d.ts.map