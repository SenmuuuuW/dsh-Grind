import type { WakeResult } from '../lecture/prompt.js';
import type { AheadSide } from './ahead.js';
export declare function workRoutes({ store, running, wake, reply }: AheadSide & {
    readonly reply: (sessionId: string, extra?: Partial<WakeResult>) => Record<string, unknown>;
}): {
    '/work': (body: unknown) => Promise<Record<string, unknown>>;
    /** 交了，导师却停下了没看：再叫一次。 */
    '/work/again': (body: unknown) => Promise<Record<string, unknown>>;
    '/work/skip': (body: unknown) => Promise<Record<string, unknown>>;
    /** 导师说前面缺一块。学习者点了头，才请它加这一节。 */
    '/work/bridge': (body: unknown) => Promise<Record<string, unknown>>;
    '/work/switch': (body: unknown) => Promise<Record<string, unknown>>;
};
//# sourceMappingURL=work-http.d.ts.map