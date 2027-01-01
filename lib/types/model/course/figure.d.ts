import type { Circuit, LabFigure } from '../circuit/plan.js';
import type { Action } from '../lecture/types.js';
export declare const FIGURE_TYPES: readonly ["chalk", "scene", "plot", "diagram", "plane", "table", "bars", "ray", "molecule"];
export type Figure = Extract<Action, {
    type: (typeof FIGURE_TYPES)[number];
}>;
export interface Pictured {
    readonly circuit?: Circuit | undefined;
    readonly lab?: LabFigure | undefined;
    readonly figure?: Figure | undefined;
}
/** 把题上的图抄一份。`asking`：还没答，电路图里要遮的先遮上。 */
export declare const pictureOf: ({ circuit, lab, figure }: Pictured, asking?: boolean) => Pictured;
export declare const hasPicture: ({ circuit, lab, figure }: Pictured) => boolean;
/** 图上写着的字：名字、标注、数。编号和画法不算。 */
export declare function wordsOn(figure: Figure): string[];
/** 给导师看的：图里画了什么。原样写，太长就截断。 */
export declare const pictureLine: ({ circuit, lab, figure }: Pictured) => string;
/** 存成文件的笔记里画不了图，用话写清题图里有什么。 */
export declare function pictureWords({ circuit, lab, figure }: Pictured, zh: boolean): string;
//# sourceMappingURL=figure.d.ts.map