import type { Inquiry, Part } from './types.js';
export declare const chargeTopic: RegExp;
export declare const equationTopic: RegExp;
export declare const compositionTopic: RegExp;
export declare const structureTopic: RegExp;
export declare const energyTopic: RegExp;
export declare const ledgerTopic: RegExp;
export declare const verifyOnly: RegExp;
export declare const examplesBlocked: RegExp;
export declare const aliases: Map<string, string>;
export declare const eqArrow: RegExp;
export declare function equationTokens(sentence: string): Part[] | undefined;
export declare function equationLike(raw: string): boolean;
export declare const asExample: (q: Inquiry) => "举个例子。" | "For example, ";
export declare const stateError: (err: unknown) => string;
export declare function conditions(raw: string): boolean;
export declare function chemistryMention(q: Inquiry): boolean;
//# sourceMappingURL=matter-read.d.ts.map