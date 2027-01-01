import type { Chalk, Engine, Inquiry, Study } from './types.js';
export declare function check(scene: Chalk): string[];
export declare function study(scene: Chalk, zh: boolean): Study;
/** Only compare known corresponding parts. A tutor may legitimately add stations or batches in stages. */
export declare function conflict(q: Inquiry, actual: Chalk): string | undefined;
export declare const engine: Engine;
//# sourceMappingURL=flow.d.ts.map