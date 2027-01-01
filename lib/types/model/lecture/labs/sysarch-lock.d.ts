import { type Params } from './lab-kit.js';
export type Task = 'L' | 'M' | 'H';
type Tick = {
    run: Task | null;
    owner: 'L' | 'H' | null;
    blocked: boolean;
    inherited: boolean;
    left: Record<Task, number>;
    wait: number;
    intrusion: number;
};
export declare function lockPlan(p: Params): {
    ticks: Tick[];
    high: number;
    middle: number;
    release: number;
    take: number;
    wait: number;
    intrusion: number;
    end: number;
};
export declare function lockAt(p: Params, t: number): {
    run: Task | null;
    owner: "L" | "H" | null;
    blocked: boolean;
    inherited: boolean;
    left: Record<Task, number>;
    time: number;
    i: number;
    waited: number;
    extra: number;
    remaining: (job: Task) => number;
    ticks: Tick[];
    high: number;
    middle: number;
    release: number;
    take: number;
    wait: number;
    intrusion: number;
    end: number;
};
export declare const priority: import("./definitions.js").LessonLab;
export {};
//# sourceMappingURL=sysarch-lock.d.ts.map