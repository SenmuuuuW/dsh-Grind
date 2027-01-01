/** Only a request to edit is a mutation. A teacher adding two travel times,
 * asking if a return trip exists, or naming a goal does not add an edge. */
import type { Network } from './graph-data.js';
import { type Link } from './graph-read.js';
type Mode = 'add' | 'drop' | 'reverse' | 'weight' | 'direction' | 'replace' | 'look';
export interface Command {
    kind: Mode;
    link: Link;
    dest?: Link;
    copy?: string | undefined;
}
type Intent = {
    actions: Command[];
    query: string;
} | string | undefined;
export declare const modifying: (s: string) => boolean;
export declare const protectedSpeech: (s: string) => boolean;
export declare function journey(raw: string, g: Network, focus: readonly string[], zh: boolean): Intent;
export {};
//# sourceMappingURL=graph-journey.d.ts.map