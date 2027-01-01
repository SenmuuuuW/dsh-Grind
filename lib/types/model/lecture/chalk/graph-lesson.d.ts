import type { Chalk, Draft, Inquiry, Part, Proposal } from './types.js';
export declare const fail: (why: string) => Proposal;
export declare const tidyId: (name: string, ids: Set<string>) => string;
export declare function vertex(name: string, ids: Set<string>): Part;
export declare const unitNames: (s: string) => Set<string>;
export declare function makeWalk(id: string, s: string, names: string[], ids: Map<string, string>, weighted: boolean, dir: boolean, unit?: string): Part | undefined;
export declare function explainTrace(scene: Chalk, zh: boolean, steps: Draft[], dual?: boolean): void;
export declare function fresh(q: Inquiry): Proposal | undefined;
//# sourceMappingURL=graph-lesson.d.ts.map