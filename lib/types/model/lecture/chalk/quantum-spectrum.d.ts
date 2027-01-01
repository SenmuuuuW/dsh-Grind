import { type Lesson } from './quantum-text.js';
export declare const heatCue: RegExp;
export declare const energyUnit: string;
export declare function canonicalUnit(raw: string): string;
export declare function convert(value: number, from: string, to: string): number;
export declare function temperatures(text: string, reduced: boolean): {
    to: number | undefined;
    from: number | undefined;
    rest: string;
};
export declare function thermalLesson(text: string, zh: boolean): Lesson;
//# sourceMappingURL=quantum-spectrum.d.ts.map