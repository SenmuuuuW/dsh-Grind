import type { Chalk, Part, Study } from './types.js';
export interface Pane {
    key: string;
    title: string;
    scene: Chalk;
    study: Study;
}
export interface Pair {
    left: Pane;
    right: Pane;
    link?: Part | undefined;
    end: number;
}
export declare function panes(scene: Chalk, zh: boolean, validate?: boolean): Pair;
//# sourceMappingURL=linked-panels.d.ts.map