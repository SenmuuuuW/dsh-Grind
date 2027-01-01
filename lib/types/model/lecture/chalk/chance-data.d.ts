import type { Part } from './types.js';
import { type Expr, type Formula, type Material } from './chance-read.js';
export declare const more = "\u8FD8\u6709\u6570\u5B57\u6216\u6761\u4EF6\u6CA1\u6709\u5BF9\u5E94\u4E0A\u3002\u8BF7\u9010\u9879\u6307\u660E\u6570\u636E\u548C\u6240\u6C42\u4E8B\u4EF6\u3002Some of the supplied conditions are not accounted for.";
export declare function namedQuestion(parts: Part[], phrase: string, forms: Formula[], fallback?: Expr): Part;
export declare function sample(raw: string, forms: Formula[], zh: boolean): Material | undefined;
export declare function matrix(raw: string, forms: Formula[]): Material | undefined;
export declare function confusion(raw: string, zh: boolean): Material | undefined;
export declare function balls(raw: string, forms: Formula[], zh: boolean): Material | undefined;
//# sourceMappingURL=chance-data.d.ts.map