import type { Element } from '../../model/lecture/elements.js';
import type { Chalk, Revise } from '../../model/lecture/chalk/types.js';
type Cue = {
    name: string;
    board: string;
    type: 'chalk' | 'revise';
    value?: number | undefined;
};
export type Cues = Map<number, Cue>;
export declare function takeCues(input: unknown, cues: Cues): unknown;
export declare function bindCue(a: Chalk | Revise, known: ReadonlyMap<string, Element>, cue: Cue, say: string): number | undefined;
export {};
//# sourceMappingURL=semantic-position.d.ts.map