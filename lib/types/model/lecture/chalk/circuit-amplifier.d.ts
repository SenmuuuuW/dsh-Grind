import type { Chalk, Inquiry, Proposal } from './types.js';
export declare function inverseOf(scene: Chalk | undefined): {
    s: import("./circuit-solve.js").Result;
    amp: import("./circuit-net.js").Edge;
    input: import("./circuit-net.js").Edge;
    rin: import("./circuit-net.js").Edge;
    rf: import("./circuit-net.js").Edge;
} | undefined;
export type Loop = NonNullable<ReturnType<typeof inverseOf>>;
export declare function amplifierScore(q: Inquiry): 0 | 4;
export declare function amplifierPlan(q: Inquiry): Proposal | undefined;
//# sourceMappingURL=circuit-amplifier.d.ts.map