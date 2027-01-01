import type { Figure } from '../../model/course/figure.js';
import type { QuizArgs } from '../../model/course/schema.js';
type Sent = QuizArgs['questions'][number];
export interface Drawn {
    readonly figure?: Figure;
    readonly problems: readonly string[];
}
/** 读一张图。编号由程序给，「先猜」「举例」这两栏题目里用不上。 */
export declare function readFigure(raw: Readonly<Record<string, unknown>> | undefined): Drawn;
/** 图上写着对的那一项，又没写别的选项：等于把答案印出来了。几项都在图上的是「看图认」，不算。 */
export declare function printsAnswer(figure: Figure, { question, options, answer }: Pick<Sent, 'question' | 'options' | 'answer'>): string | undefined;
export declare function figureProblems(q: Sent, { figure, problems }: Drawn): readonly string[];
/** 说的是有形状的东西、报了具体的一处，却一张图都没有。只提一次，导师觉得不用，原样再送就行。 */
export declare function undrawn(args: QuizArgs): string[];
export {};
//# sourceMappingURL=figure.d.ts.map