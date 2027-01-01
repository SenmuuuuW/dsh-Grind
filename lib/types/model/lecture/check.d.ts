import type { Clipping } from '../book/article.js';
import type { BookPage } from '../book/types.js';
import { type Element } from './elements.js';
import { type PlaneNames } from './check-plane.js';
import { type Action, type Locale, type SegmentKind, type Step } from './types.js';
export { actionsOf, elementsOf, type Element } from './elements.js';
export interface CheckInput {
    readonly kind: SegmentKind;
    readonly steps: readonly Step[];
    /** 之前已经上板的东西，可以被这一段继续圈、继续动。 */
    readonly onBoard: ReadonlyMap<string, Element>;
    readonly reserved?: ReadonlySet<string> | undefined;
    readonly drawn?: readonly Action[] | undefined;
    /** 试排一个公式，返回错误原因，排得出返回 null。 */
    readonly checkTex: (tex: string) => string | null;
    /** 这张图拿到了没有，返回原因，拿到了返回 null。不给就不查。 */
    readonly checkPick?: ((pick: string) => string | null) | undefined;
    readonly seenPick?: ((pick: string) => boolean) | undefined;
    /** 这份资料的这一页上有哪些字；翻不到就返回原因。不给就是这节课没有带资料。 */
    readonly pageOf?: ((book: string, page: number, /** 要按位置标，得先看过那一页的图。 */ area?: boolean) => BookPage | string) | undefined;
    /** 往年卷子上的这一题印着哪些字，一块一块的；没有这一题就返回原因。 */
    readonly questionOf?: ((q: string) => readonly Pick<BookPage, 'lines'>[] | string) | undefined;
    /** 论文上要剪的这一块印着哪些字，一块一块的；剪不出来就返回原因。 */
    readonly clipOf?: ((clip: Clipping) => readonly Pick<BookPage, 'lines'>[] | string) | undefined;
    /** 这堂课用哪种语言讲。只有救场时要替导师说一句才用得到。 */
    readonly locale?: Locale | undefined;
}
/** `step` 从 1 数起；0 说的是整段。 */
export interface Issue {
    readonly step: number;
    readonly message: string;
}
export declare const issueLines: (issues: readonly Issue[]) => string;
export declare function checkAction(action: Action, known: ReadonlyMap<string, Element>, { checkTex, checkPick, seenPick, pageOf, questionOf, clipOf, reserved }: Pick<CheckInput, 'reserved' | 'checkTex' | 'checkPick' | 'seenPick' | 'pageOf' | 'questionOf' | 'clipOf'>, planes: PlaneNames): string[];
export declare function checkSteps(input: CheckInput): Issue[];
//# sourceMappingURL=check.d.ts.map