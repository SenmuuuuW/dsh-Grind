import { type Material } from './kit-types.js';
interface Turn {
    readonly full: number;
    readonly waits: readonly string[];
    readonly what: 'start' | 'ok' | 'wait' | 'wake';
}
/** 生产者放、消费者拿；放不下、没得拿就等着，条件一有就叫醒一个。 */
export declare function buffer(size: number, start: number, run: readonly string[]): Turn[];
type Lines = (number | undefined)[][];
export declare function cacheRun(blocks: readonly number[], sets: number, ways: number): {
    set: number;
    hit: boolean;
    held: Lines;
}[];
export declare const SYSTEM: readonly Material[];
export {};
//# sourceMappingURL=kit-system.d.ts.map