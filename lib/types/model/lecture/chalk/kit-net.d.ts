import { type Material } from './kit-types.js';
interface Sent {
    readonly n: number;
    readonly at: number;
    readonly lost: boolean;
    readonly why?: 'dup' | 'timer';
}
/** 最基本的可靠传输：收到就回「下一个要几」，同一个号重复回了 3 次就补发，不然等到超时。 */
export declare function delivery(count: number, lost: number, rtt: number, timeout: number): {
    sent: Sent[];
    acks: {
        ask: number;
        at: number;
    }[];
    done: number;
};
export declare const NET: readonly Material[];
export {};
//# sourceMappingURL=kit-net.d.ts.map