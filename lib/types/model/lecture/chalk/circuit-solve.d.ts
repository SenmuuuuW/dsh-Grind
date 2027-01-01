import type { Edge, Net, Quantity } from './circuit-net.js';
import type { Chalk } from './types.js';
export interface Branch {
    v: number;
    i: number;
}
export interface State {
    potential: Map<string, number>;
    branch: Map<string, Branch>;
}
export interface Charge {
    initial: number;
    final: number;
    tau: number;
    resistance: number;
    time: number;
    span: number;
}
export interface Result extends State {
    net: Net;
    rc?: Charge;
    amplifier?: {
        ideal: number;
        rail: 'low' | 'high' | 'linear';
    };
    conducting?: boolean;
}
export declare const chargeAt: (rc: Charge, t: number) => number;
export declare function solve(scene: Chalk): Result;
export declare function read(s: Result, p?: Edge, q?: Quantity): number;
export declare function validate(s: Chalk): string[];
//# sourceMappingURL=circuit-solve.d.ts.map