import type { Chalk, Part } from './types.js';
import { sumLoads, type Action, type Channel, type System } from './rig-action.js';
import { type Ask } from './rig-geo.js';
type Status = 'none' | 'ok' | 'under' | 'indeterminate' | 'inconsistent' | 'slack' | 'lift' | 'singular';
export interface Response {
    channel: Channel;
    value: number;
    force: Action;
}
export interface Balance {
    status: Status;
    answers: Response[];
    failed?: Channel;
}
export interface Rig extends System {
    total: ReturnType<typeof sumLoads>;
    solution: Balance;
    subject: Part | undefined;
    selected: Action | undefined;
    result: Response | undefined;
    ask: Ask;
    end: number;
    at: number;
    final: boolean;
    components: boolean;
}
export declare const isReact: (s: System, p: Part) => boolean;
export declare function solve(source: Chalk): Rig;
export declare const phase: (r: Rig, hidden: boolean) => number;
export declare function validate(scene: Chalk): string[];
export declare function canPredict(r: Rig): boolean;
export declare function reading(r: Rig): {
    value: number;
    unit: string;
} | undefined;
export {};
//# sourceMappingURL=rig-solve.d.ts.map