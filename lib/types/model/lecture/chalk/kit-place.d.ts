import type { Board, Frame, Ink, Mark, Pt } from './kit-build.js';
export interface Box {
    readonly x: number;
    readonly y: number;
    readonly w: number;
    readonly h: number;
}
interface Base {
    id: string;
    owner: string;
    tone: Ink;
}
export type Sheet = Base & ({
    k: 'line';
    d: string;
    dash: boolean;
    w: number;
    fill: boolean;
    clip?: string | undefined;
    heads: readonly string[];
} | {
    k: 'dot';
    x: number;
    y: number;
    r: number;
    hollow: boolean;
    mark?: Mark | undefined;
} | {
    k: 'rect';
    x: number;
    y: number;
    w: number;
    h: number;
    rx: number;
    fill: boolean;
    dash: boolean;
} | {
    k: 'oval';
    x: number;
    y: number;
    rx: number;
    ry: number;
    fill: boolean;
    dash: boolean;
} | {
    k: 'text';
    x: number;
    y: number;
    text: string;
    size: number;
    strong: boolean;
    halo: boolean;
} | {
    k: 'cross';
    x: number;
    y: number;
} | {
    k: 'thing';
    x: number;
    y: number;
    size: number;
    what: string;
});
export interface Panel extends Box {
    readonly frame: Frame;
    readonly px: (p: Pt) => Pt;
    readonly back: (p: Pt) => Pt;
}
export interface Paper {
    readonly w: number;
    readonly h: number;
    readonly panels: readonly Panel[];
    readonly rules: readonly Sheet[];
    readonly items: readonly Sheet[];
    readonly clashes: readonly string[];
}
export interface Written {
    readonly box: Box;
    readonly text: string;
}
export declare function place(board: Board, w: number, narrow?: boolean): Paper;
export {};
//# sourceMappingURL=kit-place.d.ts.map