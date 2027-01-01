export interface Link {
    a: string;
    b: string;
    directed?: boolean | undefined;
    weight?: number | undefined;
    /** Offset in the normalized text for compound edits. */
    at: number;
}
export type Direction = boolean | undefined;
export declare function stripName(raw: string): string;
export declare function withoutVisitOrder(s: string): string;
export declare const withoutNeighbourRule: (s: string) => string;
export declare const cleanText: (src: string) => string;
/** Preserve a stated order, including isolated vertices and numeric labels. */
export declare function declarations(text: string): string[];
type Options = {
    edit: boolean;
    known: string[];
    directed: Direction;
};
export declare function readLinks(source: string, opt: Options): Link[];
export {};
//# sourceMappingURL=graph-read.d.ts.map