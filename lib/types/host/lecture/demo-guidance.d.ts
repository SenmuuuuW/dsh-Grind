import type { Circuit } from '../../model/circuit/plan.js';
import { type ShelfLesson } from '../../model/lecture/shelf.js';
/** 给导师照着改的两张：分压偏置共射放大，和它的交流通路。 */
export declare const COMMON_EMITTER: Circuit;
export declare const AC_PATH: Circuit;
export declare function boardGuidance({ title, en, ask, now, points, selected, segment, topic, unit }: ShelfLesson, observations: readonly string[], ready: ReadonlyMap<string, string>): string;
//# sourceMappingURL=demo-guidance.d.ts.map