import type { Chalk } from './types.js';
import { type Batch, type Station, type Transfer } from './flow-input.js';
export interface Visit {
    job: number;
    step: number;
    station: string;
    next: string | undefined;
    lane: number;
    arrival: bigint;
    start: bigint;
    ready: bigint;
    finish: bigint;
    delivered: bigint;
}
export interface Job {
    index: number;
    serial: number;
    batch: Batch;
    release: bigint;
    done: bigint;
    waiting: bigint;
    visits: Visit[];
}
interface Pool {
    station: Station;
    free: bigint[];
    visits: Visit[];
    work: bigint;
    occupied: bigint;
    waiting: bigint;
}
export interface Path {
    from: string;
    to: string | undefined;
    key: string;
    link: Transfer | undefined;
    lag: bigint;
    batches: string[];
}
/** Event times remain exact, including ties. An assigned server is occupied over [start,finish).
 * Service is strictly positive, so all same-time arrivals are already known before dispatch.
 * Simultaneous arrivals use batch declaration order, then item index. */
export declare function schedule(scene: Chalk): {
    jobs: Job[];
    operations: Visit[];
    paths: Map<string, Path>;
    pools: Map<string, Pool>;
    order: Job[];
    first: Job;
    last: Job;
    maxWait: Job;
    firstWait: Visit | undefined;
    firstTrip: Visit | undefined;
    innerWait: Visit | undefined;
    heavy: Pool[];
    uniform: boolean;
    concurrent: boolean;
    supplyBound: boolean;
    points: bigint[];
    timeline: bigint[];
    frame: (t: bigint) => number;
    end: number;
    stations: {
        id: string;
        name: string;
        unit: import("./flow-time.js").Unit;
        service: number | undefined;
        rate: number | undefined;
        capacity: number;
        distance: number | undefined;
        speed: number | undefined;
        delay: number | undefined;
        transit: import("./flow-time.js").Ratio;
    }[];
    batches: {
        id: string;
        name: string;
        unit: import("./flow-time.js").Unit;
        route: string[];
        order: number;
        count: number;
        start: number;
        interval: number;
        times: number[] | undefined;
        bytes: number | undefined;
        bits: number | undefined;
        ask: import("./flow-input.js").Ask | undefined;
        cycle: number | "slowest" | undefined;
        inspect: number | undefined;
    }[];
    indexed: Map<string, {
        id: string;
        name: string;
        unit: import("./flow-time.js").Unit;
        service: number | undefined;
        rate: number | undefined;
        capacity: number;
        distance: number | undefined;
        speed: number | undefined;
        delay: number | undefined;
        transit: import("./flow-time.js").Ratio;
    }>;
    network: boolean;
    links: Map<string, {
        id: string;
        from: string;
        to: string;
        delay: number;
        unit: import("./flow-time.js").Unit;
        travel: import("./flow-time.js").Ratio;
    }>;
    unit: import("./flow-time.js").Unit;
    timer: {
        unit: import("./flow-time.js").Unit;
        ticks: ({ n, d }: import("./flow-time.js").Ratio) => bigint;
        base: (u: import("./flow-time.js").Unit) => bigint;
        value: (t: bigint, u?: import("./flow-time.js").Unit) => number;
        label: (t: bigint, u?: import("./flow-time.js").Unit) => string;
        withUnit: (t: bigint, u?: import("./flow-time.js").Unit) => string;
    };
    rates: Map<string, import("./flow-time.js").Ratio>;
    inspect: bigint | undefined;
    ask: import("./flow-input.js").Ask;
    cycle: bigint | undefined;
};
export type Schedule = ReturnType<typeof schedule>;
export type State = 'future' | 'queue' | 'busy' | 'hold' | 'moving' | 'complete';
export interface ItemState {
    job: Job;
    state: State;
    visit?: Visit | undefined;
    fraction: number;
}
export declare function position(job: Job, t: bigint): ItemState;
export declare function snapshot(a: Schedule, at?: number): {
    time: bigint;
    at: number;
    items: ItemState[];
    active: ItemState[];
    moving: ItemState[];
    waiting: ItemState[];
    done: Job[];
    future: ItemState[];
    queue: ItemState | undefined;
    encounters: Visit[];
    traveled: ItemState | undefined;
    occupied: Map<string, {
        active: ItemState[];
        waiting: ItemState[];
        used: bigint;
    }>;
};
export type Frame = ReturnType<typeof snapshot>;
export {};
//# sourceMappingURL=flow-sim.d.ts.map