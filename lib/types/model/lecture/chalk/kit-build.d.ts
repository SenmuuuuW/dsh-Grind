import type { Chalk, Knob } from './types.js';
export interface Pt {
    readonly x: number;
    readonly y: number;
}
export type Range = readonly [number, number];
export type Ink = 'ink' | 'blue' | 'hot' | 'green' | 'violet' | 'muted';
export declare const INKS: readonly Ink[];
export type Side = 'above' | 'below' | 'left' | 'right' | 'center';
export interface Frame {
    id: string;
    kind: 'axes' | 'space' | 'lanes';
    x?: Range | undefined;
    y?: Range | undefined;
    xLabel: string;
    yLabel: string;
    names: readonly string[];
    equal: boolean;
    bare: boolean;
}
interface Base {
    id: string;
    owner: string;
    frame: string;
    tone: Ink;
    off: boolean;
}
export type Mark = Base & ({
    k: 'path';
    pts: readonly Pt[];
    closed: boolean;
    fill: boolean;
    arrow?: 'end' | 'both' | undefined;
    dash: boolean;
    thick: boolean;
    free: boolean;
} | {
    k: 'link';
    a: Pt;
    b: Pt;
    from?: string | undefined;
    to?: string | undefined;
    text: string;
    arrow?: 'end' | 'both' | undefined;
    dash: boolean;
    thick: boolean;
    bend: number;
    lost: boolean;
} | {
    k: 'force';
    a: Pt;
    on?: string | undefined;
    size: number;
    angle: number;
    text: string;
    dash: boolean;
} | {
    k: 'dot';
    a: Pt;
    hollow: boolean;
    move: readonly string[];
} | {
    k: 'oval';
    a: Pt;
    rx: number;
    ry: number;
    fill: boolean;
    dash: boolean;
} | {
    k: 'box';
    a: Pt;
    w?: number | undefined;
    h?: number | undefined;
    text: string;
    note: string;
    fill: boolean;
    dash: boolean;
    square: boolean;
} | {
    k: 'label';
    a: Pt;
    text: string;
    side?: Side | undefined;
    big: boolean;
} | {
    k: 'dim';
    a: Pt;
    b: Pt;
    text: string;
} | {
    k: 'thing';
    a: Pt;
    what: string;
    size: number;
    text: string;
});
/** `minor`：不动它也讲得通的条件，收起来，不堆在图下面。 */
export interface Dial extends Knob {
    readonly of?: string | undefined;
    readonly minor?: boolean | undefined;
}
export interface Read {
    readonly id: string;
    readonly text: string;
    readonly value: number;
    readonly unit: string;
    readonly options?: readonly string[] | undefined;
    readonly first: boolean;
}
export interface Board {
    readonly frames: readonly Frame[];
    readonly marks: readonly Mark[];
    readonly reads: readonly Read[];
    readonly end: number;
    readonly at: number;
    readonly notes: readonly string[];
}
type Over = ReadonlyMap<string, number>;
export declare class KitError extends Error {
}
export declare class Kit {
    private readonly scene;
    private readonly zh;
    private readonly hidden;
    private readonly cover;
    private readonly scopes;
    private readonly knobs;
    private readonly notes;
    private over;
    private at;
    private end;
    private readonly fixed;
    readonly secrets: Set<string>;
    /** `cover`：还没讲到的几个读数，连图上用到它们的字一起写成「?」。 */
    constructor(scene: Chalk, zh: boolean, hidden: boolean, cover?: readonly string[]);
    private letsOf;
    private read;
    /** 名字找谁：先看循环里的编号，再看这份素材自己的条件和算出来的量，最后看整张图的参数。 */
    private value;
    private num;
    /** 图上这个式子写出来，是不是就把要猜的数说出去了：用到了答案，或者写的就是它。 */
    private tells;
    private words;
    /** 每个能动的量各取两头，看图最大会有多大，拖的时候才不会一会儿放大一会儿缩小。 */
    private extremes;
    dials(): readonly Dial[];
    /** 一个能拖的点，在某组条件下落在哪。 */
    locate(mark: Mark): ((over: Over) => Pt) | undefined;
    private home;
    /** `hold`：坐标轴照这个范围，不自己另定。 */
    board(hold?: ReadonlyMap<string, Pick<Frame, 'x' | 'y'>>): Board;
    /** 素材里的一件，能单独点亮：`m.root1`。 */
    holds(name: string): boolean;
    /** 能单独点亮的都有谁，点错了好告诉导师。 */
    partsOf(name: string): string[];
    /** `all`：还没走到那一步、图下没列出来的也算，图上的字可能已经用到它。 */
    reads(all?: boolean): Read[];
    private frames;
    private visible;
    private marks;
    private loops;
    private draw;
    private find;
    private curve;
}
export {};
//# sourceMappingURL=kit-build.d.ts.map