import type { Solid } from './solid.js';
import type { Thing } from './things.js';
import type { Liquid, Ware } from './ware.js';
export declare const FRAME: {
    readonly w: 100;
    readonly h: 70;
};
/** 一只手多长，和小零件的半径。 */
export declare const REACH = 8;
export declare const BLOCK_R = 3.7;
export declare const MOST_PARTS = 24;
/** `ghost`：虚线框，用来画空着等填的位置，和没拿到的东西。`gone`：拿掉。 */
export declare const LOOKS: readonly ["plain", "bright", "faint", "ghost", "gone"];
export type Look = (typeof LOOKS)[number];
/** 学习者自己的（橙）、错的（红）、对的（绿）。不写就是普通的蓝。 */
export declare const TONES: readonly ["mine", "wrong", "right"];
export type Tone = (typeof TONES)[number];
export declare const SIDES: readonly ["above", "below", "left", "right"];
export type Side = (typeof SIDES)[number];
export interface ScenePart {
    id: string;
    is: 'thing' | 'box' | 'block' | 'shape' | 'solid' | 'ware' | 'pipe' | 'line' | 'dot' | 'text' | 'word';
    /** 正中间在哪。`line` 是从哪里开始。 */
    x?: number | undefined;
    y?: number | undefined;
    /** 牌子、说明和线上写的字；小画下面的名字。 */
    text?: string | undefined;
    /** 牌子上小一号的第二行。新词的大白话也写在这。 */
    note?: string | undefined;
    look?: Look | undefined;
    tone?: Tone | undefined;
    thing?: Thing | undefined;
    /** 小零件有几只手（1 到 6），第一只手朝哪（度，0 是右边，顺时针）。 */
    hands?: number | undefined;
    turn?: number | undefined;
    /** 拉住哪一块的第几只手，从 1 数起。被拉住的那块，自己的第 1 只手就用来拉它。 */
    on?: string | undefined;
    hand?: number | undefined;
    /** 正多边形：半径和几条边，不写边数就是圆。连位置和半径都不写，就是正好包住所有小零件的那一圈，由程序算。 */
    r?: number | undefined;
    sides?: number | undefined;
    /** 椭圆：`r` 是横着的一半，`ry` 是竖着的一半。 */
    ry?: number | undefined;
    /** 线：从哪样东西到哪样东西，或者从 x,y 到 x2,y2。 */
    from?: string | undefined;
    to?: string | undefined;
    x2?: number | undefined;
    y2?: number | undefined;
    arrow?: boolean | undefined;
    thick?: boolean | undefined;
    /** 绕着 `about`（不写就绕画布正中间）转一圈，画出一样的几份。 */
    around?: number | undefined;
    about?: string | undefined;
    /** 说明和新词贴着哪样东西、贴在哪一边。不写哪一边就由程序挑空着的。 */
    by?: string | undefined;
    side?: Side | undefined;
    /** 立体图形：哪一种，长、宽（往后）、高各多少份，顶点叫什么、标不标。`r` 是整个图的一半大。怎么拆成棱和顶点见 `solid.ts`。 */
    solid?: Solid | undefined;
    size?: number[] | undefined;
    names?: string[] | undefined;
    letters?: boolean | undefined;
    /** 点落在 `from` 到 `to` 的几成处，不写就是中点。 */
    at?: number | undefined;
    /** 仪器：哪一件，装了几成满，里面什么颜色。接在谁的哪个口上写在 `on`。 */
    ware?: Ware | undefined;
    fill?: number | undefined;
    liquid?: Liquid | undefined;
    /** 从哪个立体图形、哪件仪器上拆出来的，是哪个口。导师不写，程序填。 */
    of?: string | undefined;
    port?: string | undefined;
}
export interface SceneAction {
    type: 'scene';
    id: string;
    parts: ScenePart[];
    label?: string | undefined;
}
export interface SceneChange {
    id: string;
    x?: number | undefined;
    y?: number | undefined;
    text?: string | undefined;
    note?: string | undefined;
    look?: Look | undefined;
    tone?: Tone | undefined;
    r?: number | undefined;
    ry?: number | undefined;
    on?: string | undefined;
    fill?: number | undefined;
    liquid?: Liquid | undefined;
}
/** 接着往主图上画。`spread`：每一只空着的手都拉上一块新的，来几遍。`clear`：没在 `change` 里提到的旧东西都收起来，换个远近看同一件事。 */
export interface GrowAction {
    type: 'grow';
    target: string;
    add?: ScenePart[] | undefined;
    change?: SceneChange[] | undefined;
    spread?: number | undefined;
    clear?: boolean | undefined;
}
export interface Vec {
    readonly x: number;
    readonly y: number;
}
/** `hands`：每只手朝哪，按度数。 */
export interface Placed extends Vec {
    readonly hands: readonly number[];
}
export interface Rect {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
}
export declare const reach: ({ x, y }: Vec, deg: number, far: number) => Vec;
export type Places = ReadonlyMap<string, Placed>;
/** 每样东西摆在哪。拉着手的小零件，跟着它拉住的那块走。 */
export declare function placesOf(parts: readonly ScenePart[]): Places;
/** 还空着的手：伸出去的那一头没有别的零件。 */
export declare function freeHands(parts: readonly ScenePart[], places?: Places): {
    readonly id: string;
    readonly hand: number;
    readonly way: number;
    readonly at: Vec;
}[];
export declare const wraps: ({ is, x, y, r }: ScenePart) => boolean;
/** 画过这一步以后，图上有哪些东西。拿掉的不留。 */
export declare function grown(parts: readonly ScenePart[], { add, change, spread: rounds, clear }: Pick<GrowAction, 'add' | 'change' | 'spread' | 'clear'>): ScenePart[];
export declare const FONT: {
    readonly text: 15;
    readonly note: 12.5;
};
/** 说明太长就折行。 */
export declare function foldText(text: string, size: number, most?: number): string[];
export interface Words {
    readonly text: readonly string[];
    readonly note: readonly string[];
    readonly w: number;
    readonly h: number;
}
/** 写着的字折成几行、占多少像素（不含牌子的边）。 */
export declare function wordsOf({ is, text, note }: Pick<ScenePart, 'is' | 'text' | 'note'>): Words;
export declare const THING_SCALE = 1.35;
export declare const THING_PX: {
    readonly w: 103;
    readonly h: 70;
};
/** 每样东西占多少像素。 */
export declare function sizeOf(part: ScenePart): {
    readonly w: number;
    readonly h: number;
};
/** `px`：画布的一格是几个像素。 */
export declare function rectOf(part: ScenePart, at: Vec, px?: number): Rect;
/** 点的名字写在哪一块：朝 `hands[0]` 那边，正好让开点。字长就多让一点，不压在点上。 */
export declare function nameOf(part: ScenePart, at: Placed, px: number): Rect;
export declare const cross: (a: Rect, b: Rect) => number;
export declare const outside: ({ x, y, w, h }: Rect) => number;
/** 线段在框里走了多长。 */
export declare function through([a, b]: readonly [Vec, Vec], { x, y, w, h }: Rect): number;
type Ends = readonly [Vec, Vec];
export declare const linesOf: (parts: readonly ScenePart[], places: Places, px: number) => Ends[];
/** 贴着别的东西的说明和新词摆在哪。照先后一样一样挑，先摆好的不会因为后来多了东西又挪地方。 */
export declare function tagsOf(parts: readonly ScenePart[], places?: Places, px?: number): ReadonlyMap<string, Vec>;
/** 一条线的两头。连着东西的，停在它的边上。 */
export declare function endsOf(part: ScenePart, parts: readonly ScenePart[], places: Places, px?: number): readonly [Vec, Vec] | undefined;
/** 线上的字写在哪：平时在正中间；那里有别的东西挡着就沿着线挪一挪，线太短、写上去会把线整条盖住，就写到旁边。 */
export declare function labelAt([a, b]: readonly [Vec, Vec], text: string, parts: readonly ScenePart[], places: Places, px?: number, busy?: readonly Rect[]): Vec;
/** 每条线上的字占着哪一块，先画的先占，后来的让开。 */
export declare function lineNames(parts: readonly ScenePart[], places: Places, px: number): ReadonlyMap<string, Rect>;
export declare const turned: ({ x, y }: Vec, about: Vec, deg: number) => Vec;
/** 圆和椭圆占的一半宽、一半高；斜着的按转过以后算。 */
export declare function halves({ r, ry, sides, turn }: ScenePart): readonly [number, number];
export declare const centreOf: (part: ScenePart, places: Places) => Vec;
export declare const corners: ({ r, sides, turn }: ScenePart, at: Vec) => Vec[];
export {};
//# sourceMappingURL=scene.d.ts.map