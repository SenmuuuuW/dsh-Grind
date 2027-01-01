import { type Q } from './algebra-q.js';
import type { Op, Step } from './algebra-rows.js';
import type { Lesson } from './algebra-solve.js';
export declare const pair: (zh: boolean) => (cn: string, en: string) => string;
export declare function val(q: Q, tex?: boolean, wrap?: boolean): string;
export declare function variable(name: string, tex?: boolean): string;
export declare function r(i: number, tex?: boolean): string;
export declare function linear(row: Q[], names: string[], tex?: boolean, constant?: Q): string;
export declare function equationText(row: Q[], names: string[], tex?: boolean): string;
export declare function opText(op: Op, tex?: boolean): string;
export declare function calculation(step: Step, col: number, tex?: boolean): string;
export declare function resultText(l: Lesson, j: number, tex?: boolean): string;
export declare function substitution(row: Q[], values: Q[], tex?: boolean): string;
export declare function rearrange(row: Q[], names: string[]): string;
//# sourceMappingURL=algebra-format.d.ts.map