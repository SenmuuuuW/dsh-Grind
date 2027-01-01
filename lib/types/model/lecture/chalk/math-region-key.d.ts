import type { Operation } from './math-curves.js';
export declare const roots: (m: Operation) => number[];
export type RegionKey = {
    serial: number;
    offset: number;
    index: number;
    point: number;
    cross?: Operation | undefined;
    inline?: boolean | undefined;
};
export declare function bandName(i: number, key?: RegionKey): string;
export declare const pointName: (key: RegionKey, i: number) => string;
export declare function compareKeys(marks: Operation[]): Map<Operation, RegionKey>;
//# sourceMappingURL=math-region-key.d.ts.map