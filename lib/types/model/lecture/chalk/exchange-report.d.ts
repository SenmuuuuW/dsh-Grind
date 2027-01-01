import type { Chalk, Reading, Study } from './types.js';
import { type Frame, type Schedule } from './exchange-model.js';
import { type Fraction } from './exchange-number.js';
export declare const noun: (name: string, zh: boolean) => string;
export declare const equilibriumValue: (a: Schedule, q: Fraction, i: number) => string;
export declare function period(a: Schedule, n: number, zh: boolean): string;
export declare const amounts: (a: Schedule, row: Fraction[]) => string;
export declare function exactShort(f: Fraction): string;
export declare const distributionNote: (a: Schedule, zh: boolean) => "这里画的是概率。单次只会处在一个状态。" | "These are probabilities. One trial occupies one state." | "按比例分配。若分的是人或车等个体，小数表示期望数量。" | "Proportional amounts. Fractional headcounts are expectations.";
export declare function forecast(a: Schedule, zh: boolean): Reading | undefined;
export declare function firstRule(a: Schedule, zh: boolean): string;
export declare function firstTransfer(a: Schedule, f: Frame, zh: boolean): string;
export declare function account(a: Schedule, f: Frame, i: number, zh: boolean): string;
export declare function eventual(a: Schedule, zh: boolean): string;
export declare function caption(a: Schedule, f: Frame, zh: boolean): string;
export declare function inspect(scene: Chalk, zh: boolean): Study;
//# sourceMappingURL=exchange-report.d.ts.map