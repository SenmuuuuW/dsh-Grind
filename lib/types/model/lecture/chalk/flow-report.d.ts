import type { Chalk, Reading, Study } from './types.js';
import type { Batch, Station } from './flow-input.js';
import { type Frame, type Job, type Schedule, type Visit } from './flow-sim.js';
export declare const batchName: (g: Batch, zh: boolean) => string;
export declare function item(a: Schedule, j: Job, zh: boolean): string;
export declare function tag(a: Schedule, j: Job): string;
export declare const namedRoute: (a: Schedule, g: Batch) => string;
export declare function conditions(a: Schedule, s: Station, zh: boolean): string;
export declare function released(g: Batch, zh: boolean): string;
export declare function shipment(g: Batch, zh: boolean): string;
export declare function inventory(a: Schedule, s: Frame, zh: boolean): string;
export declare function capacityReason(a: Schedule, zh: boolean): string;
export declare function queueReason(a: Schedule, v: Visit, zh: boolean): string;
export declare function transitReason(a: Schedule, v: Visit, zh: boolean): string;
export declare function conclusion(a: Schedule, zh: boolean): string;
export declare function predict(a: Schedule, zh: boolean): Reading;
export declare function describe(a: Schedule, f: Frame, zh: boolean): string;
export declare function study(scene: Chalk, zh: boolean): Study;
//# sourceMappingURL=flow-report.d.ts.map