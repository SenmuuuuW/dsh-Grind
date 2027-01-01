import type { Engine, Inquiry } from './types.js';
export interface Match {
    engine: Engine;
    score: number;
}
/** Use context to resolve ties, never to turn a weak association into a drawing. */
export declare function candidates(query: Inquiry): Match[];
export declare function choose(q: Inquiry): Match | undefined;
//# sourceMappingURL=rank.d.ts.map