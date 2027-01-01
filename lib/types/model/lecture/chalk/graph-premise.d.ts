/** The local rule concerns a distinct neighbour, not the number of
 * vertices, and a loop cannot witness it. Use the actual board labels. */
import type { Chalk, Revise } from './types.js';
export declare function neighbourQuestion(source: string): boolean;
export declare function neighbourShape(scene: Chalk): {
    groups: string[][];
    isolated: string[];
} | undefined;
/** One possible connection, held out from the claim about ALL connections.
 * The instructor supplied the example's vertices. Never change a student graph. */
export declare const exampleTitle: (zh: boolean) => "这只是其中一种接法" | "One possible way to connect these vertices";
export declare function connectedExample(scene: Chalk, source: string, zh: boolean): Revise | undefined;
//# sourceMappingURL=graph-premise.d.ts.map