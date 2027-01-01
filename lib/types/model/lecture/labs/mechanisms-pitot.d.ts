import { type Params } from './lab-kit.js';
export declare const sweepEnd = 8;
export declare const dynamic: (v: number, rho: number) => number;
export declare function speedAtHead(p: Params, mm: number): number | null;
export declare function pitot(p: Params, t: number): {
    rho: number;
    liquid: number;
    base: number;
    target: number;
    v: number;
    q: number;
    total: number;
    head: number;
    up: number;
    down: number;
} | null;
export type Pitot = NonNullable<ReturnType<typeof pitot>>;
export declare function pitotNote(p: Params, t: number, zh: boolean): string;
export declare const pitothead: import("./definitions.js").LessonLab;
//# sourceMappingURL=mechanisms-pitot.d.ts.map