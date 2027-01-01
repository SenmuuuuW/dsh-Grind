import { type Ask } from './flow-input.js';
import { type Unit } from './flow-time.js';
export declare function clean(source: string): string;
export declare const numericToken = "[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:[eE][+-]?\\d+)?";
export interface Group {
    index: number;
    end: number;
    prefix: string;
    suffix: string;
    values: number[];
    unit: string;
}
export declare function timeGroups(raw: string): Group[];
export declare function stageTimes(groups: Group[]): {
    value: number;
    unit: Unit;
}[];
export declare const allAs: (groups: Group[], unit: Unit) => number[];
export declare function packetSizes(raw: string): ({
    bytes: number;
    bits?: never;
} | {
    bits: number;
    bytes?: never;
})[];
export declare const rates: (raw: string) => number[];
export declare function lengths(raw: string): number[];
export declare function speeds(raw: string): number[];
export declare function jobCounts(raw: string): number[];
export declare const packetWords: RegExp;
export declare const lineWords: RegExp;
export declare const outOfScope: RegExp;
export declare const quiet: RegExp;
export declare function question(raw: string): Ask;
//# sourceMappingURL=flow-read.d.ts.map