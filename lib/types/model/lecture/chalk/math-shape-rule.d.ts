export type Transform = [number, number, number, number];
export type Vertex = {
    id: string;
    x: number;
    y: number;
    named: boolean;
};
export declare const shapeWords: RegExp;
export declare const mappingCue: RegExp;
export declare function shapeText(s: string): string;
export declare function coordinateRule(s: string): {
    matrix?: Transform;
    bad?: boolean;
};
export declare const applyTo: (m: Transform, p: Vertex) => [number, number];
export declare const mapPart: (m: Transform, on: string[], id: string) => {
    id: string;
    kind: string;
    on: string[];
    a: number;
    b: number;
    c: number;
    d: number;
};
export declare const blockedShape: RegExp;
export declare const shapeMapTopic: RegExp;
export declare const differentShape: (s: string) => boolean;
//# sourceMappingURL=math-shape-rule.d.ts.map