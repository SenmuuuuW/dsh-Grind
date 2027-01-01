import type { Chalk } from './types.js';
export type Kind = 'source' | 'current' | 'port' | 'resistor' | 'lamp' | 'wire' | 'switch' | 'ammeter' | 'voltmeter' | 'capacitor' | 'diode' | 'opamp';
export type Quantity = 'current' | 'voltage' | 'power' | 'resistance' | 'tau';
export interface Edge {
    id: string;
    kind: Kind;
    a: string;
    b: string;
    value: number;
    closed: boolean;
    initial: number;
    time?: number | undefined;
    plus: string;
    minus: string;
    low: number;
    high: number;
    find?: Quantity | undefined;
}
export interface Net {
    edges: Edge[];
    nodes: string[];
    ground: string;
    amp: Edge | undefined;
    cap: Edge | undefined;
    diode: Edge | undefined;
    port: Edge | undefined;
    target: Edge;
    quantity: Quantity;
}
export declare const units: Record<Quantity, string>;
export declare const ohmic: (p: Edge) => boolean;
export declare const supply: (p: Edge) => boolean;
export declare const terminals: (p: Edge) => string[];
export declare const nodeName: (name: string) => string;
export declare const finite: (n: unknown) => n is number;
export declare const format: (n: number) => string;
/** Keep the SI unit in the engine; choose the prefix just for the diagram. */
export declare function metric(n: number, unit: string, digits?: number): string;
export declare const unitOf: (k: Kind) => "A" | "V" | "Ω" | "F";
export declare function nominal(p: Edge, zh: boolean): string;
export declare function net(scene: Chalk): Net;
//# sourceMappingURL=circuit-net.d.ts.map