import type { Chalk, Engine, Inquiry } from './types.js';
/** Check stated constraints only. A bore or cut can legitimately be added in
 * the next step. A partially built scene does not need to include every part. */
export declare function conflict(q: Inquiry, actual: Chalk): string | undefined;
export declare const engine: Engine;
//# sourceMappingURL=solid.d.ts.map