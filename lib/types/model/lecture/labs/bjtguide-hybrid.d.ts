import type { Text } from './lab-kit.js';
export type HybridWiring = 'mid' | 'basic' | 'loaded';
type Stage = {
    name: Text;
    why: Text;
    rule: string;
    effect: Text;
    note: Text;
};
type Page = {
    wiring: HybridWiring;
    title: Text;
    given: Text;
    steps: [Stage, Stage, Stage, Stage, Stage];
};
export declare const hybridPages: readonly Page[];
export declare const hybridPage: (m: number) => Page | undefined;
export {};
//# sourceMappingURL=bjtguide-hybrid.d.ts.map