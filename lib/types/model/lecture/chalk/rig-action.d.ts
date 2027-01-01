import type { Part } from './types.js';
import { type Node, type Scene, type XY } from './rig-geo.js';
export interface Action {
    id: string;
    p: Part;
    a: Node;
    b?: Node;
    start?: Node;
    span?: number;
    w0?: number;
    w1?: number;
    delta?: number;
    force: XY;
    magnitude: number;
    couple: number;
    m: number;
    rx: number;
    ry: number;
    offset?: number;
    foot?: XY;
    line?: XY;
    signed?: number;
    solved?: boolean;
}
export interface Channel {
    id: string;
    p: Part;
    a: Node;
    b?: Node;
    mode: 'x' | 'y' | 'couple' | 'axial';
    f: XY;
    c: number;
    r: number;
    positive?: boolean;
}
export interface System extends Scene {
    loads: Action[];
    channels: Channel[];
}
export declare function action(s: Scene, p: Part, a: Node, f: XY, couple?: number): Action;
export declare function build(s: Scene): System;
export declare function sumLoads(loads: Action[]): {
    f: XY;
    m: number;
    max: number;
    strength: number;
};
//# sourceMappingURL=rig-action.d.ts.map