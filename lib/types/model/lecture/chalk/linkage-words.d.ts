import type { Inquiry } from './types.js';
export declare const gearCue: RegExp;
export declare const sliderCue: RegExp;
export declare const fourCue: RegExp;
export declare const rodCue: RegExp;
export declare const markerCue: RegExp;
export declare const idlerCue: RegExp;
export declare const coaxCue: RegExp;
export declare const unsupported: RegExp;
export declare const follow: (q: Inquiry) => boolean;
export declare const relevant: (s: string) => boolean;
export declare function score(q: Inquiry): 1 | 0 | 3 | 4 | 5;
export declare function question(q: Inquiry): string;
export declare function normalize(s: string): string;
export declare const hasData: (s: string) => boolean;
export interface Datum {
    raw: string;
    v: number;
    index: number;
    end: number;
    left: string;
    right: string;
    used: boolean;
}
export declare function numberValue(raw: string): number;
export declare const binding = "\\s*(?:(?:\u5206\u522B|\u4F9D\u6B21|\u53D6|\u6709|\u7684|\u4E3A|\u662F|\u7B49\u4E8E|\u7EA6|\u8FBE\u5230|\u8C03\u5230|\u8C03\u81F3|\u79FB\u52A8\u5230|\u63D0\u9AD8\u5230|\u589E\u52A0\u5230|\u6539(?:\u5230|\u6210|\u4E3A)?|\u53D8(?:\u5230|\u6210|\u4E3A)|\u6362(?:\u6210|\u4E3A)|\u8F6C\u5230|\u8F6C\u8FC7|:|=|of\\b|is\\b|has\\b|to\\b|at\\b|now\\b|with\\b)\\s*)*";
export declare function prefix(key: string): RegExp;
export declare class Words {
    readonly raw: string;
    readonly zh: boolean;
    readonly numbers: Datum[];
    unit: string;
    constructor(text: string, zh: boolean);
    fail(cn: string, en: string): never;
    get free(): Datum[];
    take(n: Datum): number;
    find(key: string, suffix?: RegExp): Datum | undefined;
    read(key: string, suffix?: RegExp): number | undefined;
    need(v: number | undefined, key: string): number;
    done(): void;
}
export interface Drive {
    rpm?: number;
    cw?: boolean;
    sweep?: number;
    start?: number;
}
export declare function driver(w: Words): Drive;
//# sourceMappingURL=linkage-words.d.ts.map