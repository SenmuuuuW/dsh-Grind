/** A teaching clock can stop on a switch. Only clear, consecutive intervals
 * are inferred from speech. Other force windows can be given explicitly by id. */
import { type Motion } from './motion-calc.js';
import type { Chalk, Draft, Part, Reading } from './types.js';
export declare function timeReading(clock: Part, b: Part, m: Motion, zh: boolean): Reading;
export declare function schedule(s: string, parts: Part[]): number | false | undefined;
export declare function playClock(s: string, body: Part, parts: Part[], duration: number): Part;
export declare function switches(scene: Chalk, body: Part, zh: boolean): Draft[];
//# sourceMappingURL=motion-clock.d.ts.map