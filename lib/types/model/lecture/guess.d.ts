/**
 * 先猜再讲：学习者先画一笔、拖几根柱子、动一动活模型，再和真的比。
 * 差在哪由程序算，说法也由程序写，所以马上就能说，不用等导师，也不会说错。不打分，只说事实。
 */
import type { Chalk } from './chalk/types.js';
import type { Schematic } from '../circuit/plan.js';
import type { LiveAction } from './live.js';
import type { Action, BarsAction, Guess, Locale, PhysicsAction, PlotAction } from './types.js';
/** 一条曲线记成横轴上等距的这么多个高度。 */
export declare const GUESS_POINTS = 41;
type Drawn = PlotAction | BarsAction;
export type GuessAction = Drawn | LiveAction | PhysicsAction | Schematic | Chalk;
/** 这一步画之前可以先猜，就给出导师的那句邀请。 */
export declare const inviteOf: (action: Action | undefined) => string | undefined;
export declare const guessXs: ({ xMin, xMax }: Pick<PlotAction, "xMin" | "xMax">) => number[];
/** 先猜的时候柱子能拖到多长：比最长的还多出一截，看不出答案在哪。 */
export declare function barsTop({ items }: Pick<BarsAction, 'items'>): number;
/** 拖一格是多少：整齐的数，一共五十格上下。 */
export declare function barsStep(action: Pick<BarsAction, 'items'>): number;
/** 收到的这份猜测对不对得上这张图。 */
export declare const guessFits: (action: Action | undefined, guess: readonly number[]) => boolean;
export type Verdict = {
    readonly kind: 'close';
}
/** 这一段方向反了。`up`：真的是往上。 */
 | {
    readonly kind: 'turned';
    readonly from: number;
    readonly to: number;
    readonly up: boolean;
}
/** 画成了一条直线。 */
 | {
    readonly kind: 'straight';
    readonly bend: 'fast-first' | 'slow-first' | 'turns';
    readonly up: boolean;
}
/** `sound`：每一段的走向都对。 */
 | {
    readonly kind: 'gap';
    readonly at: number;
    readonly drew: number;
    readonly real: number;
    readonly sound: boolean;
}
/** `flipped`：和给出来的第一根比，大小猜反了。 */
 | {
    readonly kind: 'bar';
    readonly index: number;
    readonly drew: number;
    readonly real: number;
    readonly flipped: boolean;
};
export declare const judge: (action: Drawn, guess: readonly number[]) => Verdict;
/** 猜中了，或者差得不多。 */
export declare const nailed: (action: GuessAction, guess: readonly number[]) => boolean;
/** 说给学习者听的一两句话：念出来，也写在图下面。英文那份还会给导师看。 */
export declare function verdictText(action: GuessAction, guess: Guess, locale: Locale): string;
/** 先猜这件事放得对不对。返回原因，没问题返回 null。 */
export declare function checkGuess(action: GuessAction, at: {
    readonly lesson: boolean;
    readonly index: number;
    readonly used: boolean;
    readonly checkTex: (tex: string) => string | null;
}): string | null;
export {};
//# sourceMappingURL=guess.d.ts.map