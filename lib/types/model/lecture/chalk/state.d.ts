import type { Chalk, Field, Reading, Revise, Study } from './types.js';
export type Revision = Omit<Revise, 'type' | 'target'>;
export type Snapshot = {
    ok: true;
    scene: Chalk;
    resolved: Chalk;
    study: Study;
} | {
    ok: false;
    issues: string[];
};
export declare const binding: (field: Field | undefined) => string | undefined;
export declare function inspect(given: Chalk, zh?: boolean): Snapshot;
/** Moving a bound handle — whether via the tutor or the student — updates every dependent object.
 * Supply an explicit vars list with set to detach or rebind an object intentionally. */
export declare function revise(scene: Chalk, patch: Revision, zh?: boolean): Snapshot;
export declare const manual: typeof revise;
export declare function facts(scene: Chalk, zh?: boolean): string;
export declare function predictionOf(scene: Chalk, zh?: boolean): Reading | undefined;
export declare function validPrediction(scene: Chalk, guess: readonly number[]): boolean;
export declare function judgeChalk(scene: Chalk, guess: readonly number[], zh: boolean): {
    text: string;
    close: boolean;
};
//# sourceMappingURL=state.d.ts.map