import type { Chalk, Inquiry, Knob, Part, Proposal, Revise } from './types.js';
export declare const decimal: string;
export declare const numRe: RegExp;
export declare const numbers: (s: string) => number[];
export declare const contextOf: (q: Inquiry) => string;
export declare const plain: (q: Inquiry) => string;
export declare const incomplete: (q: Inquiry, cn: string, en: string) => Proposal;
export declare const hasGiven: (s: string) => boolean;
export declare const exampleOk: (q: Inquiry) => boolean;
export declare const pickId: (taken: Part[], id: string) => string;
export declare const display: (id: string) => string;
export declare function knob(name: string, value: number, span?: number): Knob;
export declare function substitute(scene: Chalk): Chalk;
export declare function simulate(before: Chalk, step: Revise): Chalk;
export type Patch = Omit<Revise, 'target' | 'type'>;
export type Next = {
    say: string;
    patch: Patch;
};
interface Lesson {
    title: string;
    parts: Part[];
    say: string;
    focus?: string[] | undefined;
    vars?: Knob[] | undefined;
    example?: boolean | undefined;
    next?: Next[] | undefined;
    guess?: string | undefined;
    at?: number | undefined;
}
export declare const build: (q: Inquiry, base: Lesson) => Proposal;
export declare const revise: (q: Inquiry, patch: Patch, say: string, conclude?: boolean) => Proposal;
export {};
//# sourceMappingURL=math-lesson.d.ts.map