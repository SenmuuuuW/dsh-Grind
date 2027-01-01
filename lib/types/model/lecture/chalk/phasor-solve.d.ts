import type { Chalk } from './types.js';
import { type C } from './phasor-complex.js';
import { type Edge, type Setup } from './phasor-net.js';
export interface Reading {
    v: C;
    i: C;
    /** Absorbed complex power for a branch, delivered complex power for the driving port. */
    power: C;
    /** Current phase relative to voltage. Positive means earlier. */
    lead: number | undefined;
}
export interface Point {
    node: Map<string, C>;
    branch: Map<string, Reading>;
    output: Reading;
    test?: 'V' | 'A' | undefined;
    hz: number;
}
export interface Fault {
    hz: number;
    problem: 'short' | 'open' | 'indeterminate';
}
export type Response = Point | Fault;
export interface Solution {
    net: Setup;
    state: Response;
    degrees: number;
    time: number;
}
export declare function impedance(e: Edge, omega: number): C;
export declare function admittance(e: Edge, omega: number): C;
export declare function reading(v: C, i: C): Reading;
export declare function branchAt(net: Setup, point: Point, e: Edge): Reading;
export declare function inputRatio(net: Setup, point: Point): C | 'open' | undefined;
export declare function response(net: Setup, hz?: number): Response;
export declare function solve(s: Chalk): Solution;
export declare function diagnosis(net: Setup, f: Fault, zh: boolean): "串联 LC 的电抗恰好抵消。无电阻时，非零电压源不能维持有限的正弦稳态电流。" | "At ideal series resonance a nonzero voltage drive has no finite sinusoidal steady-state current." | "负载等效阻抗为零，理想电压源无法维持有限电流。" | "The load impedance is zero. An ideal voltage source cannot sustain a finite current." | "并联 LC 的电纳恰好抵消。没有电阻支路时，非零电流源不能维持有限的正弦稳态电压。" | "At ideal parallel resonance a nonzero current drive has no finite sinusoidal steady-state voltage." | "负载等效导纳为零，理想电流源无法维持有限电压。" | "The load admittance is zero. An ideal current source cannot sustain a finite voltage." | "这组连接没有可确定的有限稳态解。检查悬空节点、互相冲突的理想源或无损谐振。" | "No reliable unique steady state. Check floating nodes, ideal sources and lossless resonance.";
//# sourceMappingURL=phasor-solve.d.ts.map