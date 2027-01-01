import type { Chalk, Inquiry } from './types.js';
export declare const wantsTrial: RegExp;
export declare const follow: (q: Inquiry) => boolean;
export declare function score(q: Inquiry): 0 | 3 | 4 | 5 | 6;
export declare function question(q: Inquiry): string;
export declare function hasInput(s: string): boolean;
export declare function powerConflict(raw: string): "请保留非线性项，改用普通板书 / do not drop nonlinear terms" | undefined;
export declare function original(q: Inquiry): Chalk;
//# sourceMappingURL=algebra-input.d.ts.map