import type { Circuit, LabFigure } from './plan.js';
/** 连省略的默认条件一起固定。日后调整课上示范的初值，不改变这道题。 */
export declare function saveFigure(lab: LabFigure): LabFigure;
export declare function readoutProblems(q: {
    lab?: LabFigure | undefined;
    circuit?: Circuit | undefined;
    options: string[];
    answer: string | string[];
}): string[];
//# sourceMappingURL=readout.d.ts.map