import type { NodeBox } from './layout.js';
import type { DiagramAction } from './types.js';
/** 一分为二的树：导师按格子写位置，左边那枝常常落在父节点正下方，看不出是左是右。有这样的分叉，就把每个分叉的父节点挪到两枝中间。 */
export declare function forked(action: DiagramAction, nodes: readonly NodeBox[]): readonly NodeBox[];
//# sourceMappingURL=forked.d.ts.map