import type { Chalk, Part, Proposal, Study } from './types.js';
import { probeAt } from './motion-calc.js';
import type { Vec, XY } from './motion-calc.js';
/** In a staged point-field lesson a positive, stationary test charge is a
 * direction marker. Older q probes without a stage still measure force. */
export declare function pureElectric(s: Chalk, p: Part): boolean;
export declare function electricSelection(s: Chalk, p: Part, fields: Vec[], hidden?: boolean): {
    visible: Vec[];
    net: boolean;
    directions: boolean;
};
export declare function direction(v: XY, zh: boolean): string;
export declare function heading(v: XY, zh: boolean): string;
type Reading = ReturnType<typeof probeAt>;
export declare function electricStudy(s: Chalk, p: Part, zh: boolean, f: Reading): Study;
export declare function electricLesson(s: Chalk, probe: Part, zh: boolean): Proposal;
export {};
//# sourceMappingURL=electric-study.d.ts.map