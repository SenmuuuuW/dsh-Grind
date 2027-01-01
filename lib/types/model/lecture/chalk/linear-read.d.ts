import type { Inquiry } from './types.js';
import { type Mode, type Operation } from './linear-core.js';
export declare function modeOf(t: string): Mode | undefined;
export declare function score(q: Inquiry): number;
export declare function ordinal(value: string): number;
/** A label is data, never a JavaScript expression. Preserve leading zeros and repeated values. */
export declare function labels(raw: string): (string | number)[] | undefined;
type Read = {
    ops: Operation[];
    error?: 'missing' | 'limit' | 'unsupported' | undefined;
    explicitEmpty?: boolean | undefined;
};
/** Parse a small, ordered set of spoken operations. A question about the next item is a read. */
export declare function read(text: string, size?: number): Read;
export {};
//# sourceMappingURL=linear-read.d.ts.map