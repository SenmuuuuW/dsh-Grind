export declare const parallelTrip: RegExp;
/** Avoid assigning minutes to scores, currency, or arbitrary numbers. */
export declare function timeWords(s: string): string;
export declare function travelClauses(input: string, units: string): string;
export declare function travelHeader(s: string): boolean;
/** Prefixes such as “一条从…” describe the segment, not the stop. */
export declare function routeWords(s: string): string;
/** A Chinese parenthetical dash after a completed clause is punctuation.
 * Keep actual dash-separated vertices (including A——B) intact. */
export declare function narrativeBreaks(s: string): string;
/** Only no-cost transfers can be omitted by a plain shortest path. */
export declare const freeTransfer: RegExp;
export declare const sameDirection: RegExp;
export declare const serviceCount: RegExp;
//# sourceMappingURL=graph-route-speech.d.ts.map