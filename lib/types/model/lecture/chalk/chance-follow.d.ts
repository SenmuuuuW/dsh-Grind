import type { Change, Chalk, Inquiry } from './types.js';
export declare function follow(q: Inquiry): {
    scene: Chalk;
    first: {
        at: number;
        set?: Change[] | undefined | undefined;
        title?: string | undefined | undefined;
        add?: import("./types.js").Part[] | undefined | undefined;
        drop?: string[] | undefined | undefined;
        vars?: import("./types.js").Knob[] | undefined | undefined;
        focus?: string[] | undefined | undefined;
        track?: string | boolean | undefined | undefined;
        compare?: boolean | undefined | undefined;
        type: "revise";
        target: string;
    };
} | undefined;
//# sourceMappingURL=chance-follow.d.ts.map