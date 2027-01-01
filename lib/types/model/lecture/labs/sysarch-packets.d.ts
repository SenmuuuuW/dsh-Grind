import { type Params } from './lab-kit.js';
export declare function trainPlan(p: Params): {
    packets: {
        id: number;
        start: number;
        sent: number;
        head: number;
        full: number;
        wait: number;
        send: number;
        out: number;
        front: number;
        done: number;
    }[];
    first: {
        id: number;
        start: number;
        sent: number;
        head: number;
        full: number;
        wait: number;
        send: number;
        out: number;
        front: number;
        done: number;
    };
    last: {
        id: number;
        start: number;
        sent: number;
        head: number;
        full: number;
        wait: number;
        send: number;
        out: number;
        front: number;
        done: number;
    };
    inMs: number;
    outMs: number;
    end: number;
};
export type Packet = ReturnType<typeof trainPlan>['last'];
export declare function trainAt(p: Params, t: number): {
    time: number;
    waiting: {
        id: number;
        start: number;
        sent: number;
        head: number;
        full: number;
        wait: number;
        send: number;
        out: number;
        front: number;
        done: number;
    }[];
    serving: {
        id: number;
        start: number;
        sent: number;
        head: number;
        full: number;
        wait: number;
        send: number;
        out: number;
        front: number;
        done: number;
    } | undefined;
    delivered: number;
    received: number;
    waited: number;
    packets: {
        id: number;
        start: number;
        sent: number;
        head: number;
        full: number;
        wait: number;
        send: number;
        out: number;
        front: number;
        done: number;
    }[];
    first: {
        id: number;
        start: number;
        sent: number;
        head: number;
        full: number;
        wait: number;
        send: number;
        out: number;
        front: number;
        done: number;
    };
    last: {
        id: number;
        start: number;
        sent: number;
        head: number;
        full: number;
        wait: number;
        send: number;
        out: number;
        front: number;
        done: number;
    };
    inMs: number;
    outMs: number;
    end: number;
};
export declare const milliseconds: (t: number) => string;
export declare const trainScale: (p: Params) => {
    min: number;
    max: number;
    start: number;
    step: number;
};
export declare const train: import("./definitions.js").LessonLab;
//# sourceMappingURL=sysarch-packets.d.ts.map