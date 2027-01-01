import type { Part } from './types.js';
import { type Group } from './flow-read.js';
import type { Unit } from './flow-time.js';
export interface RouteSpec {
    names: string[];
    prefix: string;
    suffix: string;
}
export declare function routes(raw: string): RouteSpec[];
export declare function stationList(raw: string, size: number): string[] | undefined;
export declare function precedingName(prefix: string): string | undefined;
export declare const clocked: RegExp;
export declare const asynchronous: RegExp;
export declare const stageCount: (raw: string) => number | undefined;
type Role = 'service' | 'prop' | 'transfer' | 'start' | 'gap' | 'times' | 'clock' | 'inspect';
export declare function timing(raw: string, network: boolean): Record<Role, Group[]>;
export type Timing = ReturnType<typeof timing>;
export declare function one(g: Group[], u: Unit): number | undefined;
export declare function arrivalFields(t: Timing, unit: Unit): Partial<Part>;
export declare function givenCount(raw: string, arrivals: Part['arrivals'], network: boolean): number | undefined;
export {};
//# sourceMappingURL=flow-describe.d.ts.map