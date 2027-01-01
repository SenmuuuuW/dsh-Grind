import type { Part } from './types.js';
import { type Lesson } from './quantum-text.js';
export declare const spinCue: RegExp;
export declare const pathCue: RegExp;
export declare const anglePattern: string;
export declare function degrees(raw: string): number;
export declare function trials(text: string): {
    rest: string;
    count: number | undefined;
    seed: number;
};
export interface Elementary {
    index: number;
    p: Part;
}
export declare function operations(text: string): {
    rest: string;
    parts: Part[];
};
export declare function spinLesson(text: string, zh: boolean): Lesson;
//# sourceMappingURL=quantum-states.d.ts.map