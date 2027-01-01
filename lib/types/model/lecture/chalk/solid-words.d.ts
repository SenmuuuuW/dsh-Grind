import type { Inquiry, Part } from './types.js';
import { type Point } from './solid-space.js';
export declare const viewCue: RegExp;
export declare const sliceCue: RegExp;
export declare const sleeveCue: RegExp;
export declare const holeCue: RegExp;
export declare const moveCue: RegExp;
export declare const follow: (q: Inquiry) => boolean;
export declare function score(q: Inquiry): 0 | 3 | 5;
export declare function question(q: Inquiry): string;
export declare const hasInput: (s: string) => boolean;
export declare function normalize(text: string): string;
export declare const number = "[+-]?(?:\\d+(?:\\.\\d+)?|\\.\\d+)(?:\\s*/\\s*\\d+(?:\\.\\d+)?)?";
export declare const measure = "(?:mm|cm|\u03BCm|dm|km|nm|ft|in(?![a-z])|m(?![a-z]))";
export declare const equal = "\\s*(?:(?:\u4E3A|\u662F|\u6709|\u7B49\u4E8E|\u53D6\u503C|\u8BBE[\u6210\u4E3A]|\u6362[\u6210\u4E3A]|\u53D8[\u6210\u4E3A]|\u6539[\u5230\u6210\u4E3A]|\u79FB\u5230|\u79FB\u52A8\u5230|\u8C03\u6574\u5230|\u6539|\u53D6|=|:|to\\b|of\\b|is\\b|now\\b|equals\\b)\\s*)*";
export declare const regexp: (s: string) => RegExp;
export declare const signed: (s: string) => number;
export declare function named(t: string, prefix: string): string | undefined;
export declare class Reading {
    used: Set<number>;
    unit: string;
    readonly raw: string;
    readonly zh: boolean;
    constructor(raw: string, zh: boolean);
    reject(chinese: string, english: string): never;
    keep(s: string): number;
    get(s: string, key: string): number | undefined;
    require(n: number | undefined, key: string): number;
    point(s: string): Point | undefined;
    done(): void;
}
type Size = {
    w?: number;
    d?: number;
    h?: number;
};
export declare function triples(r: Reading, s: string): Size;
export declare function radius(r: Reading, s: string): number | undefined;
export declare function oriented(s: string): string | undefined;
export declare function centre(r: Reading, s: string, p: Part): void;
export {};
//# sourceMappingURL=solid-words.d.ts.map