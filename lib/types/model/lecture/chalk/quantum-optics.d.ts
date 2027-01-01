import { type Lesson } from './quantum-text.js';
export declare const interferometer: RegExp;
export declare function opticalPhase(s: string): {
    angle: number;
    rest: string;
} | {
    rest: string;
    angle?: never;
};
export declare function visibility(s: string): {
    amount: number | undefined;
    rest: string;
};
export declare const pathRecord: RegExp;
export declare const notRecorded: RegExp;
export declare function opticsLesson(text: string, zh: boolean): Lesson;
//# sourceMappingURL=quantum-optics.d.ts.map