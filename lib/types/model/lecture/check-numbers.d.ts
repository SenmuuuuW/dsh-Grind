import { type Action, type Step } from './types.js';
/** `before` 是前几段做过的动作。只报这一段新带来的对不上。 */
export declare function checkNumbers(before: readonly Action[], steps: readonly Step[]): {
    step: number;
    message: string;
}[];
//# sourceMappingURL=check-numbers.d.ts.map