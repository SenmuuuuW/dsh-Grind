import type { Edge, Quantity } from './circuit-net.js';
import type { Result } from './circuit-solve.js';
import type { Chalk, Study } from './types.js';
export declare function nameOf(p: Edge, quantity: Quantity, zh: boolean): string;
export declare function outcome(s: Result, zh: boolean): string;
export declare function selected(s: Result, scene: Chalk): Edge;
export declare function flowing(s: Result, p: Edge, ground?: string): string;
export declare function about(s: Result, p: Edge, zh: boolean): string;
export declare function summary(s: Result, zh: boolean): string | undefined;
export declare const junction: (s: Result) => string | undefined;
export declare function nodeFlow(s: Result, node: string): {
    id: string;
    incoming: number;
}[];
export declare function teach(s: Result, p: Edge, zh: boolean): string;
export declare function study(scene: Chalk, zh: boolean): Study;
//# sourceMappingURL=circuit-report.d.ts.map