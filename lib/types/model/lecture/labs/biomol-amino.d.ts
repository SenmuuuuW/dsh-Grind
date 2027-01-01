import { type Params, type Text } from './lab-kit.js';
import { type Crossing } from './biomol-curve.js';
export declare const aminoTypes: {
    pi: number;
    name: Text;
    symbol: string;
    pk: number[];
    initial: number;
    losses: ("carboxyl" | "amino" | "acidSide" | "baseSide")[];
}[];
export declare function aminoAt(amino: number, ph: number): {
    acid: {
        pi: number;
        name: Text;
        symbol: string;
        pk: number[];
        initial: number;
        losses: ("carboxyl" | "amino" | "acidSide" | "baseSide")[];
    };
    forms: {
        charge: number;
        part: number;
    }[];
    ph: number;
    main: number;
    tie: boolean;
    net: number;
    charge: number;
    amino: boolean;
    carboxyl: boolean;
    side: string;
};
export declare function ionStops(p: Params): Crossing[];
export declare function aminoFrame(p: Params, t: number): {
    acid: {
        pi: number;
        name: Text;
        symbol: string;
        pk: number[];
        initial: number;
        losses: ("carboxyl" | "amino" | "acidSide" | "baseSide")[];
    };
    forms: {
        charge: number;
        part: number;
    }[];
    ph: number;
    main: number;
    tie: boolean;
    net: number;
    charge: number;
    amino: boolean;
    carboxyl: boolean;
    side: string;
};
export declare function chargeAt(amino: number, ph: number): number;
export declare const aminocharge: import("./definitions.js").LessonLab;
//# sourceMappingURL=biomol-amino.d.ts.map