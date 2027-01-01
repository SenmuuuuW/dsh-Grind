import type { Chalk, Part, Study } from './types.js';
export declare const allowedAtoms: string[];
export interface Atom {
    id: string;
    symbol: string;
    charge: number;
    x?: number | undefined;
    y?: number | undefined;
    links: {
        id: string;
        to: string;
        order: number;
    }[];
    valence: number;
    nonbond: number;
    shell: number;
    filled: boolean;
    bonded: number;
}
export interface Bond {
    id: string;
    from: string;
    to: string;
    order: number;
}
export declare const stick: (order: number) => string;
export declare function molecule(scene: Chalk): {
    atoms: Atom[];
    bonds: Bond[];
    indexed: Map<string, Atom>;
    components: {
        ids: string[];
        formula: string;
        charge: number;
        edges: number;
        electrons: number;
    }[];
    total: number;
    shared: number;
    missing: Atom[];
    selected: Atom | undefined;
    end: number;
    at: number;
};
export type Molecule = ReturnType<typeof molecule>;
export declare function atomName(a: Atom): string;
export declare function atomFacts(a: Atom, zh: boolean): string;
export declare function moleculeStudy(m: Molecule, zh: boolean): Study;
/** Unbranched condensed structural notation. Hydrogens are part of the written groups. */
export declare function chain(raw: string, prefix?: string): Part[];
//# sourceMappingURL=matter-molecule.d.ts.map