import type { Part, Reading, Study } from './types.js';
import type { Channel } from './rig-action.js';
import { type XY } from './rig-geo.js';
import { type Response, type Rig } from './rig-solve.js';
export declare const unitM: (r: Rig) => string;
export declare const turn: (m: number, zh: boolean) => "逆时针" | "顺时针" | "counterclockwise" | "clockwise" | "无转动趋势" | "no turning effect";
export declare const forceName: (p: Part, zh: boolean) => string;
export declare const asXY: (p: XY) => string;
export declare function label(c: Channel, zh: boolean): string;
export declare function askLabel(r: Rig, zh: boolean): string;
export declare function predictLabel(r: Rig, zh: boolean): string;
export declare function problem(r: Rig, zh: boolean): string;
export declare function insight(r: Rig, zh: boolean, hidden?: boolean): string;
export declare function reactionName(x: Response, zh: boolean, r: Rig): string;
export declare function hint(r: Rig, zh: boolean): Reading | undefined;
export declare function facts(r: Rig, zh: boolean): Study;
//# sourceMappingURL=rig-teach.d.ts.map