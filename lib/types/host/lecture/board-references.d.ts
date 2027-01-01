/** Repair the external spelling of an edit only when the ownership is
 * unambiguous. No numbers, units, topology, animation times or guesses are
 * inferred here. The normal per-step validation still owns those. */
import { type Cues } from './semantic-position.js';
import { type Element } from '../../model/lecture/elements.js';
import type { Step } from '../../model/lecture/types.js';
export declare function resolveEdits(steps: Step[], onBoard: ReadonlyMap<string, Element>, reserved: ReadonlySet<string>, cues?: Cues): {
    steps: Step[];
    details: string[];
};
//# sourceMappingURL=board-references.d.ts.map