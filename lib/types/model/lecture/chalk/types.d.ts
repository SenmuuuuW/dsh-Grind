/** A small declarative object language shared by the live board, the replay and the tutor. */
export type ChalkDomain = 'graph' | 'math' | 'circuit' | 'motion' | 'signal' | 'matter' | 'solid' | 'flow' | 'quantum' | 'linkage' | 'algebra' | 'phasor' | 'exchange' | 'chance' | 'wave' | 'rig' | 'incline' | 'catalyst' | 'sightline' | 'linear' | 'linked' | 'kit';
export type Field = string | number | boolean | string[] | number[] | (string | number)[];
export interface Part {
    id: string;
    kind: string;
    [field: string]: Field | undefined;
}
export interface Change {
    id: string;
    [field: string]: Field | undefined;
}
export interface Knob {
    name: string;
    value: number;
    min: number;
    max: number;
    step: number;
    label?: string | undefined;
    unit?: string | undefined;
}
export interface Chalk {
    type: 'chalk';
    id: string;
    domain: ChalkDomain;
    parts: Part[];
    track?: string | boolean | undefined;
    title?: string | undefined;
    vars?: Knob[] | undefined;
    focus?: string[] | undefined;
    at?: number | undefined;
    guess?: string | undefined;
    example?: boolean | undefined;
}
export interface Revise {
    type: 'revise';
    target: string;
    add?: Part[] | undefined;
    set?: Change[] | undefined;
    drop?: string[] | undefined;
    vars?: Knob[] | undefined;
    focus?: string[] | undefined;
    at?: number | undefined;
    track?: string | boolean | undefined;
    title?: string | undefined;
    compare?: boolean | undefined;
}
export interface Reading {
    label: string;
    prompt?: string | undefined;
    reason?: string | undefined;
    value: number;
    unit?: string | undefined;
    choices?: string[] | undefined;
}
export interface Study {
    /** Visible for the assistant and circle questions. Derived solely from the current state. */
    facts: string[];
    /** The last reachable step, from 0 through end. An omitted at means the last step. */
    end?: number | undefined;
    caption?: string | undefined;
    prediction?: Reading | undefined;
}
export interface Inquiry {
    /** Unmodified current sentence, question or title. No injected directives. */
    text: string;
    /** The question and recent factual context for disambiguation. */
    context: string;
    id: string;
    previous?: Chalk | undefined;
    zh: boolean;
}
export interface Draft {
    say: string;
    do: Chalk | Revise;
}
export interface Proposal {
    steps: Draft[]; /** A precise limitation; steps must be empty if unsupported. */
    why?: string | undefined;
}
export interface Engine {
    domain: ChalkDomain;
    /** Concise authoring reference. */
    guide: string;
    /** A score of 0 is unrelated, 1 weak, 2 usable, 3+ explicit. */
    score: (q: Inquiry) => number;
    /** When recognized, construct from actual inputs or a clearly identified teaching example. */
    plan: (q: Inquiry) => Proposal | undefined;
    /** Only report statements provably incompatible with this partial construction. */
    conflict?: (q: Inquiry, actual: Chalk) => string | undefined;
    /** Scene and previous received below are resolved numeric snapshots; no $bindings. */
    check: (scene: Chalk) => string[];
    /** 谁看了都会这么补的缺项，比如没说有坡就是平地。只补图上要用的，不动存下来的原稿。 */
    fill?: (part: Part) => Part;
    study: (scene: Chalk, zh: boolean) => Study;
    /** 图里还有哪些能单独点亮的名字，parts 里没列出来。认不得就说有哪些。 */
    holds?: (scene: Chalk, id: string) => true | string | undefined;
}
export interface ChalkViewProps {
    scene: Chalk;
    /** Same-time partner for matching scales. Absent during a prediction. */
    peer?: Chalk | undefined;
    /** Original graph for a topology edit. Never pass to the before panel. */
    previousGraph?: Chalk | undefined;
    zh: boolean;
    narrow: boolean;
    /** Editable only after '自己试试'. */
    edit?: ((change: Omit<Revise, 'type' | 'target'>) => void) | undefined;
    /** Nothing about the result in SVG, DOM, title or aria while hidden. */
    hidden: boolean;
    /** Readings of a kit board nobody has worked out yet. They stand as "?". */
    cover?: readonly string[] | undefined;
    /** The picture of a quiz or homework question, always with `hidden`. The
     * construction is part of what is given, so it stays. Only results go. */
    asked?: boolean | undefined;
    /** Only for an ordinary question after a worked example. The outer shell
     * still masks computed captions, controls, comparisons and tracks. */
    preview?: 'split' | 'total' | 'pairs' | 'elapsed' | 'firstFace' | undefined;
    /** In a verbal wiring explanation do not display the final transfer plot yet. */
    detail?: 'wiring' | 'pins' | 'reading' | undefined;
    /** When a guess can be placed directly on the picture. */
    predict?: ((v: number) => void) | undefined;
    guess?: number | undefined;
    /** Identify an element on click for focus and circle questions. */
    pick?: ((id: string) => void) | undefined;
}
//# sourceMappingURL=types.d.ts.map