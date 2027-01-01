/**
 * 嘴上说「图上」，这一段里却还没有图：把最近讲过的那张搬到这一步旁边，学习者不用往回拖。
 * 不退回给导师重写，他不会因此多等。
 */
import type { Element } from './check.js';
import type { Segment, Step } from './types.js';
export declare const saysPicture: (text: string) => boolean;
type Board = ReadonlyMap<string, Pick<Element, 'type'>>;
/** `before`：这一段之前的板书，照讲的顺序。 */
export declare function broughtAlong(steps: Step[], before: readonly Pick<Segment, 'steps' | 'dropped'>[], board: Board): Step[];
export {};
//# sourceMappingURL=bring.d.ts.map