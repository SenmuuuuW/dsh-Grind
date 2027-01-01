import { type Thing } from './things.js';
import type { DiagramAction, DiagramEdge, PlotAction } from './types.js';
export interface Pt {
    readonly x: number;
    readonly y: number;
}
export interface NodeBox {
    readonly id: string;
    readonly label: string;
    readonly value: string | undefined;
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
    /** 名称折好的行；值最多会占几行（方框按最长的那个值留好位置，换值时不会忽大忽小）。 */
    readonly labelLines: readonly string[];
    readonly valueLines: number;
}
/** 某一点的斜率，两边各走一小步量出来。 */
export declare function slopeAt(fn: (x: number) => number, x: number, span: number): number;
/** 所有连线都是二次曲线，直线就是控制点在中点的特例，方块沿线移动时只用一套算法。 */
export interface EdgeCurve {
    readonly edge: DiagramEdge;
    readonly a: Pt;
    readonly c: Pt;
    readonly b: Pt;
}
/** 箭头上的字：折好的行，和第一行的位置（居中对齐，写在基线上）。 */
export interface EdgeLabel {
    readonly lines: readonly string[];
    readonly at: Pt;
}
export interface DiagramLayout {
    readonly things: ReadonlyMap<string, Thing>;
    readonly width: number;
    readonly height: number;
    readonly nodes: readonly NodeBox[];
    readonly edges: readonly (EdgeCurve & {
        readonly label?: EdgeLabel;
    })[];
}
/** 方框里有小图时，字往下让这么多。 */
export declare const THING_H = 56;
export declare const LINE_H = 17;
export declare const NODE_PAD = 28;
/** 箭头上的字：字号、行高，一行最宽多少；离方框至少留这么多，箭头也露得出来。 */
export declare const NOTE = 12;
export declare const NOTE_H = 15;
export declare const textWidth: (text: string, size: number) => number;
/** 按宽度折行：先在空格和标点后面断，一个词自己就放不下时才从中间断。 */
export declare function wrapText(text: string, width: number, size: number): string[];
export declare const wrapValue: (box: Pick<NodeBox, "w">, value: string) => string[];
export declare function curveAt({ a, c, b }: Pick<EdgeCurve, 'a' | 'b' | 'c'>, t: number): Pt;
export interface Area {
    readonly left: number;
    readonly right: number;
    readonly top: number;
    readonly bottom: number;
}
export declare const overlap: (p: Area, q: Area) => boolean;
/** `values` 是这张图以后还会换上的值，排版时一起算进去。 */
export declare function layoutDiagram(action: DiagramAction, available: number, values?: readonly {
    readonly node: string;
    readonly value: string;
}[]): DiagramLayout;
/** 找两点之间的线，反着走也行。 */
export declare function findRoute(layout: DiagramLayout, from: string, to: string): Pick<EdgeCurve, 'a' | 'b' | 'c'> | undefined;
export interface PlotLayout {
    readonly width: number;
    readonly height: number;
    readonly xSpan: number;
    readonly points: readonly (Pt | null)[];
    readonly xTicks: readonly number[];
    readonly yTicks: readonly number[];
    readonly toX: (x: number) => number;
    readonly toY: (y: number) => number;
    readonly fn: (x: number) => number;
    /** 同一张图上别的曲线，按给的顺序。 */
    readonly extra: readonly {
        readonly fn: (x: number) => number;
        readonly points: readonly (Pt | null)[];
    }[];
    readonly frame: {
        readonly left: number;
        readonly right: number;
        readonly top: number;
        readonly bottom: number;
    };
    readonly yMin: number;
    readonly yMax: number;
}
/** 不小于 `raw` 的、最近的一个好读的步子：1、2、5、10…… */
export declare function tidyStep(raw: number): number;
/** 数值很大而变化很小时增补有效位，刻度、点和校验提示保持一致。 */
export declare function plotNumber(value: number, span?: number): string;
/** 去掉算不出来的点；再去掉两头 2% 的极端值，像 1/x 这样冲到天上的曲线也能看清主体。 */
export declare function plotRange(action: PlotAction, marked?: readonly number[]): {
    min: number;
    max: number;
    valid: number;
};
/**
 * `others` 是这张图上早晚会画的别的曲线，一开始就把高低留够，免得加一条线整张图跳一下。
 * `room`：要让学习者先猜，起点上下都留出能画的地方，不然往哪边画一看就知道。
 * `heights` 是离开曲线的点各有多高，也一开始就留够。
 */
export declare function layoutPlot(action: PlotAction, available: number, others?: readonly string[], room?: boolean, heights?: readonly number[], marked?: readonly number[]): PlotLayout;
/** 离开曲线的点最远能到哪。本来就不会是负的东西（人数、斤数），不让拖到零下面。 */
export declare function freeRange({ xMin, xMax }: PlotAction, plot: PlotLayout): {
    readonly x: readonly [number, number];
    readonly y: readonly [number, number];
};
/**
 * 手拖到了 `hand`（图里的像素），离开曲线的点落在哪。横竖都落在好读的数上；
 * 还在原来那一竖排附近，横着就不动；快碰到线了就贴上去。手抖一点，也能直直地往上拖到线上。
 */
export declare function dropAt(action: PlotAction, plot: PlotLayout, hand: Pt, home: Pt): Pt;
//# sourceMappingURL=layout.d.ts.map