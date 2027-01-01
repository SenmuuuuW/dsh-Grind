/** 「数据沿着箭头走过去」：方块从哪走到哪，走过时箭头上的字往哪让。 */
import { type DiagramLayout, type EdgeCurve, type Pt } from './layout.js';
/** 方块沿线走的起止位置：停在方框外面，不盖住框里的字。两框离得太近时，先让它压住一点框边（框里的字离边 14px），还不行就只在中间那一小段走。 */
export declare function tokenSpan(layout: DiagramLayout, route: Pick<EdgeCurve, 'a' | 'b' | 'c'>, from: string, to: string, width: number): readonly [number, number];
export declare const TOKEN_H = 26;
export declare const tokenWidth: (label: string) => number;
/** 方块走过时，箭头上的字往哪让：先顺着原来那一边挪远一点，不行就换到线的另一边。`undefined` 是没碰着，`null` 是没地方让，先不写。 */
export declare function stepAside(layout: DiagramLayout, index: number, send: {
    readonly from: string;
    readonly to: string;
    readonly label: string;
}): Pt | null | undefined;
//# sourceMappingURL=moving.d.ts.map