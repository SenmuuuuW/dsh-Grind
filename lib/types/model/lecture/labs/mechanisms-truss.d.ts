import { type Params } from './lab-kit.js';
export declare function truss(p: Params): {
    L: number;
    x: number;
    h: number;
    W: number;
    ra: number;
    rb: number;
    ab: number;
    ac: number;
    bc: number;
} | null;
export type Truss = NonNullable<ReturnType<typeof truss>>;
export type NodeId = 'C' | 'A' | 'B';
export type Edge = 'AB' | 'AC' | 'BC' | 'P' | 'RA' | 'RB';
export interface Force {
    key: Edge;
    x: number;
    y: number;
    value: number;
    member: boolean;
}
export declare function onPin(s: Truss, node: NodeId): Force[];
export declare const endTruss = 9;
export declare function jointAt(t: number): {
    node: NodeId;
    part: number;
    count: number;
};
export declare const trussScale: (p: Params) => {
    min: number;
    max: number;
    step: number;
    start: number;
};
export declare const jointtruss: import("./definitions.js").LessonLab;
//# sourceMappingURL=mechanisms-truss.d.ts.map