import type { Chalk, Reading, Study } from './types.js';
import type { Scene, Unit } from './catalyst-state.js';
export declare const num: (x: number, digits?: number) => string;
export declare function percent(v: number): string;
export declare const unitName: (u: Unit | undefined, zh: boolean) => "h" | "min" | "s" | "ms" | "题设时间单位" | "time units";
export declare const rateSuffix: (s: Scene, zh: boolean) => string;
export declare const timeLabel: (s: Scene, t: number, zh: boolean) => string;
export declare const pair: (s: Scene) => string;
export declare const unchanged: (s: Scene) => boolean;
export declare const measured: (s: Scene) => boolean;
export declare const energy: (s: Scene) => boolean;
export declare const focusK: (s: Scene) => boolean;
export declare function predict(s: Scene, zh: boolean): Reading | undefined;
export declare function changeReason(s: Scene, zh: boolean): string;
export declare function energyFacts(s: Scene, zh: boolean): string;
export declare function timingFacts(s: Scene, zh: boolean): string;
export declare function equilibriumFacts(s: Scene, zh: boolean): string;
export declare function study(scene: Chalk, zh: boolean): Study;
//# sourceMappingURL=catalyst-reading.d.ts.map