import type { Chalk, Part, Study } from './types.js';
/** Formal sums, not a reaction or kinetic simulator. Inputs must have the same basis. */
export interface Term {
    name: string;
    n: number;
}
type Basis = 'biochemical' | 'standard' | 'actual';
interface Entry {
    id: string;
    left: Term[];
    right: Term[];
    from: string;
    to: string;
    factor: number;
    base: number;
    delta: number;
    before: number;
    after: number;
}
export declare function energyTicks(v: number): number;
export declare function terms(v: Part['from']): Term[];
export declare const termText: (t: Term) => string;
export declare const sumText: (terms: Term[]) => string;
export declare function net(rows: Entry[]): {
    left: Term[];
    right: Term[];
    cancelled: Term[];
    text: string;
};
export declare function energy(scene: Chalk): {
    rows: Entry[];
    current: number;
    total: number;
    visible: Entry[];
    net: {
        left: Term[];
        right: Term[];
        cancelled: Term[];
        text: string;
    };
    end: number;
    at: number;
    symbol: string;
    unit: string;
    tracked: string | undefined;
    basis: Basis;
};
export type Energy = ReturnType<typeof energy>;
export declare function budgetStudy(b: Energy, zh: boolean): Study;
export {};
//# sourceMappingURL=matter-energy.d.ts.map