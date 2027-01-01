/** Plane layers in the order travelled, starting at the object. Snell's law
 * fixes n sin(theta) through the stack. We show the intercept of ONE back-
 * projected ray with the object's vertical, not a unique oblique image.
 * OpenStax University Physics vol. 3 sections 1.3 and 2.3.
 */
import type { Chalk, Part, Study } from './types.js';
export declare const unitScale: {
    mm: number;
    cm: number;
    m: number;
    D: number;
};
export type Unit = keyof typeof unitScale;
export type Crossing = {
    part: Part;
    depth: number;
    n: number;
    x: number;
    y: number;
    afterX: number;
    afterY: number;
    angle: number;
};
export type Path = {
    slabs: Crossing[];
    eye: Part;
    observer: number;
    unit: Unit;
    angle: number;
    depth: number;
    x: number;
    apparent: number;
    limit: number;
    pair?: {
        second: Path;
        intercept: number;
    };
};
export declare function traceView(s: Chalk): Path;
export declare function explanation(t: Path, step: number, zh: boolean): string;
export declare function study(s: Chalk, zh: boolean): Study;
//# sourceMappingURL=sightline-path.d.ts.map