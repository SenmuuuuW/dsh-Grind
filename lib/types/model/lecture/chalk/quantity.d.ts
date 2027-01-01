/** Read only literal physical quantities. Keep case for prefixes (mΩ ≠ MΩ).
 * Normalize notation, not algebra. A slash in VCC/RC must never disappear. */
export declare function normalise(text: string): string;
export declare function conditionsOnly(text: string): string;
type Dimension = 'V' | 'A' | 'Ω' | 'Hz' | 'F' | 'K' | '°C' | 'kg' | 'm' | '°' | 'm/s' | 'm/s²' | 'N/m' | 'N' | 'kg/m³' | 'L' | '' | '?';
export type Unit = Dimension | 'kN' | 'mV' | 'mA' | 'μA' | 'pA' | 'kΩ' | 'μF' | 'cm';
/** Format is [dimension, decimal exponent, optional scale for non-metric units]. */
type Scale = readonly [Dimension, number, number?];
export declare class Quantity {
    readonly left: string;
    readonly right: string;
    readonly digits: string;
    readonly rawUnit: string;
    private readonly scale;
    readonly label: string;
    readonly symbol: string;
    constructor(left: string, right: string, digits: string, rawUnit: string, scale: Scale);
    get symmetric(): boolean;
    get dimension(): Dimension;
    get ambiguous(): boolean;
    as(unit: Unit): number | undefined;
}
export declare function quantities(text: string): Quantity[];
export {};
//# sourceMappingURL=quantity.d.ts.map