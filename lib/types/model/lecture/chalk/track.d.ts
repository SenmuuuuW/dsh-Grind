import type { Chalk, Inquiry, Knob, Proposal, Reading } from './types.js';
export interface Sample {
    x: number;
    y?: number | undefined;
}
/** With track:true the horizontal axis is playback, not a second parameter.
 * Never attach seconds to an algorithm step, event number or geometrical construction. */
export declare function playhead(s: Chalk, end: number, zh: boolean): Knob;
export declare function response(scene: Chalk, k: Knob, out: Reading, zh: boolean): Sample[];
export declare function rangeOf(text: string): {
    id: string;
    field: string | undefined;
    low: number;
    high: number;
    l: string | undefined;
    r: string | undefined;
} | undefined;
export declare function separateRange(text: string): {
    prompt: string;
    range: string;
} | undefined;
export declare function trackRange(q: Inquiry, scene: Chalk): Proposal | undefined;
//# sourceMappingURL=track.d.ts.map