/** Rational classroom quantities. Zero-probability conditioning stays undefined. */
export interface Mass {
    n: bigint;
    d: bigint;
}
export declare const zero: Mass, one: Mass;
export declare const hundred: Mass;
export declare function fail(what: string): never;
export declare const message: (e: unknown) => string;
export declare function mass(n: bigint, d?: bigint): Mass;
export declare const add: (x: Mass, y: Mass) => Mass;
export declare const sub: (x: Mass, y: Mass) => Mass;
export declare const mul: (x: Mass, y: Mass) => Mass;
export declare const ratio: (x: Mass, y: Mass) => Mass;
export declare const eq: (x: Mass, y: Mass) => boolean;
export declare const sum: (values: Mass[]) => Mass;
export declare const complement: (x: Mass) => Mass;
export declare function parse(raw: string): Mass;
export declare function read(raw: unknown, id: string, mode?: 'count' | 'weight' | 'probability'): Mass;
export declare function numeric(q: Mass): number;
export declare const exact: (q: Mass) => string;
export declare function literal(q: Mass): string | number;
export declare function values(q: Mass[]): string[] | number[];
export declare function show(q: Mass, percentage?: boolean, digits?: number): string;
export declare const pct: (x: Mass) => string;
export declare function normalized(row: Mass[], id: string): void;
//# sourceMappingURL=chance-mass.d.ts.map