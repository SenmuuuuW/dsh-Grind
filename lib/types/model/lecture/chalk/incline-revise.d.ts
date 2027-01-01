import type { Chalk, Revise, Inquiry, Field } from './types.js';
import { type Frame } from './incline-model.js';
export type Edit = Omit<Revise, 'type' | 'target'>;
export declare function resolve(s: Chalk): Chalk;
export declare function preview(scene: Chalk, c: Edit): Chalk;
type Fields = Record<string, Field | undefined>;
/** A change of angle replaces an old trig description atomically, so no stale sine
 * or cosine survives. A moved parameter is still linked to the same shared knob. */
export declare function update(scene: Chalk, surface?: Fields, block?: Fields, at?: number): Edit;
export declare function atPhase(text: string, f: Frame, zh: boolean): number | undefined;
export interface EditResult {
    action: Revise;
    next: Chalk;
    frame: Frame;
}
export declare function revision(q: Inquiry): EditResult | undefined;
export {};
//# sourceMappingURL=incline-revise.d.ts.map