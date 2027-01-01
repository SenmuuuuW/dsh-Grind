/** 只画接线、不算读数的电路：三极管、场效应管、运放、电容、二极管、交流源、地和电源端。
 * 放大电路、直流通路、交流通路都靠它当场搭出来。读数由导师讲，图上一个数也不替他算。
 */
import type { Circuit, Part } from './plan.js';
/** 三只脚的。 */
export declare const TRIPODS: readonly ["npn", "pnp", "nmos", "pmos", "opamp"];
export declare const DRAWN_KINDS: readonly ["capacitor", "inductor", "diode", "zener", "led", "ac", "current", "controlled", "npn", "pnp", "nmos", "pmos", "opamp"];
export type DrawnKind = (typeof DRAWN_KINDS)[number];
/** 接到哪儿就停在哪儿的一头：地、电源端、信号从这儿进、从这儿出。 */
export declare const ENDS: readonly ["ground", "supply", "in", "out"];
export interface End {
    at: string;
    is: (typeof ENDS)[number];
    name?: string | undefined;
}
export declare const wideRE: RegExp;
export declare const wideWireRE: RegExp;
export declare const wideIdRE: RegExp;
export declare const isTripod: (p: Part) => boolean;
export declare const drawnOnly: (d: Circuit) => boolean;
/** 一样元件占着哪一段格子（`pair`），和单独伸出去的那只脚（`lone`）。 */
export declare function legs(p: Part): {
    readonly pair: readonly [string, string];
    readonly lone?: string;
};
export declare const pinsOf: (p: Part) => string[];
/** 三只脚摆得对不对：两只脚在同一列、中间正好隔一格，另一只在隔壁那列、正对着空出来的一格。 */
export declare function tripodProblem(p: Part): string | null;
/** 名字、端点和悬空的线头。摆放有没有重叠由 `layout` 管。 */
export declare function wiringProblems(d: Circuit): string[];
/** 导师回头看板上有什么。 */
/** 讲「电流从 VIN 经 D1、RL、D4 回来」时，中间那几段导线也要亮，不然路是断的。从电源出发的一圈收得拢。 */
export declare function litLeads(d: Circuit, leads: readonly {
    readonly a: string;
    readonly b: string;
}[], names: readonly string[]): ReadonlySet<number>;
export declare const drawnFacts: (netlist: string) => string;
//# sourceMappingURL=drawn.d.ts.map