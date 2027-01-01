import type { Chalk, Part, Study } from './types.js';
export declare function mathState(scene: Chalk, zh: boolean): {
    end: number;
    geo: import("./math-geometry.js").Item[];
    data: import("./math-data.js").Series[];
    plots: import("./math-curves.js").Curve[];
    marks: import("./math-curves.js").Operation[];
    scene: Chalk;
};
export type MathState = ReturnType<typeof mathState>;
export declare function factsFor(a: MathState, zh: boolean): Study;
export declare function unitFor(p: Part, stat: Part): string | undefined;
export declare function validateMath(scene: Chalk): string[];
//# sourceMappingURL=math-state.d.ts.map