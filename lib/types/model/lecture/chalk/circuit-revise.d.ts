import type { Chalk, Revise } from './types.js';
import type { Given } from './circuit-values.js';
export declare function follow(text: string, scene: Chalk): boolean;
export declare function resolve(scene: Chalk): Chalk;
export declare function preview(scene: Chalk, edit: Revise): Chalk;
export declare function revise(previous: Chalk, text: string, given: Given[]): Revise;
//# sourceMappingURL=circuit-revise.d.ts.map