import { type Interval } from './exchange-read.js';
import { type Fraction } from './exchange-number.js';
export declare function trimName(raw: string): string;
export interface NamedMove {
    from: string;
    to: string;
    rate: Fraction;
    span: Interval;
}
export declare function arrows(raw: string): {
    edges: NamedMove[];
    spans: Interval[];
};
export declare function assignments(raw: string, known: string[]): {
    entries: Map<string, Fraction>;
    spans: Interval[];
};
export declare function pointMass(text: string): {
    name: string;
    span: Interval;
} | undefined;
export declare function targetName(text: string, names: string[]): string | undefined;
//# sourceMappingURL=exchange-names.d.ts.map