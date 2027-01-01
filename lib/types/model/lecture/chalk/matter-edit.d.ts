import type { Chalk, Change, Inquiry, Proposal, Revise } from './types.js';
export declare const editing: RegExp;
export declare const more: RegExp;
export declare function resolved(original: Chalk): {
    parts: {
        [field: string]: import("./types.js").Field | undefined;
        id: string;
        kind: string;
    }[];
    type: "chalk";
    id: string;
    domain: import("./types.js").ChalkDomain;
    track?: string | boolean | undefined;
    title?: string | undefined;
    vars?: import("./types.js").Knob[] | undefined;
    focus?: string[] | undefined;
    at?: number | undefined;
    guess?: string | undefined;
    example?: boolean | undefined;
};
export declare function revising(original: Chalk, set: Change[], fields: Partial<Revise>): {
    next: Chalk;
    action: Revise;
};
export declare function speciesIndex(raw: string, scene: Chalk): import("./matter-balance.js").Species | undefined;
export declare function reduceAction(original: Chalk): {
    next: Chalk;
    action: Revise;
};
export declare function editMatter(q: Inquiry): Proposal | undefined;
//# sourceMappingURL=matter-edit.d.ts.map