import type { Chalk, Revise } from './types.js';
import { type Field, type Source } from './wave-field.js';
import type { Numeric } from './wave-given.js';
export type Edit = Omit<Revise, 'type' | 'target'>;
export declare function preview(s: Chalk, c: Edit): Chalk;
export declare function resolved(s: Chalk): Chalk;
export declare function bind(s: Chalk, c: Edit): Edit;
export declare function combine(...changes: Edit[]): Edit;
export declare function seek(n: Field, t: number): Edit;
export declare function move(n: Field, x: number, which?: string): Edit;
export declare function snapshotWindow(n: Field, x: number): Edit;
export declare function clone(n: Field, w: Source, opposite: boolean, id?: string): Edit;
export declare function modify(n: Field, w: Source, key: Numeric, value: number): Edit;
/** Keep the crosshair at the same physical instant when the auto-scaled time window changes. */
export declare function sync(s: Chalk, c: Edit): Edit;
//# sourceMappingURL=wave-edits.d.ts.map