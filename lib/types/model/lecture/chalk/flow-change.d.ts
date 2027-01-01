import type { Change, Chalk, Revise } from './types.js';
import { type Schedule } from './flow-sim.js';
export type Patch = Omit<Revise, 'type' | 'target'>;
export declare function resolved(scene: Chalk): {
    parts: {
        [field: string]: import("./types.js").Field | undefined;
        id: string;
        kind: string;
    }[];
    type: "chalk";
    id: string;
    domain: import("./types.js").ChalkDomain;
    track?: string | boolean | undefined;
    title?: string | undefined;
    vars?: import("./types.js").Knob[] | undefined;
    focus?: string[] | undefined;
    at?: number | undefined;
    guess?: string | undefined;
    example?: boolean | undefined;
};
export declare function changeScene(old: Chalk, patch: Patch): {
    next: ReturnType<typeof resolved>;
    op: Revise;
    schedule: Schedule;
};
export declare const simple: (id: string, fields: Omit<Change, "id">) => Patch;
export declare function reroute(a: Schedule, id: string, route: string[]): Patch;
export declare function splitLast(a: Schedule, scene: Chalk, id: string, route: string[]): Patch;
export declare function transferPatch(a: Schedule, from: string, to: string, delay: number): Patch;
//# sourceMappingURL=flow-change.d.ts.map