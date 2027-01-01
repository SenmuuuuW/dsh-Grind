import type { Chalk, Part, Study } from './types.js';
import { type Level, type Trace } from './signal-solve.js';
export declare const fmt: (v: Level, digits?: number) => string;
export declare function seconds(t: number): string;
export declare const stamp: (net: Trace, frame?: number) => string;
export declare const focus: (t: Trace, s: Chalk) => Part;
export declare const edgeSymbol: (p: Part) => "↑" | "↓";
export declare function tag(p: Part, n: number): string | undefined;
export declare function brief(p: Part, zh: boolean): string;
export declare function connection(p: Part, zh: boolean): string;
export declare function sampled(t: Trace, p: Part, n?: number): Level[];
export declare function caption(t: Trace, p: Part, zh: boolean): string;
export declare function study(scene: Chalk, zh: boolean): Study;
//# sourceMappingURL=signal-read.d.ts.map