import type { Inquiry } from './types.js';
import type { Unit, Recipe, Profile } from './catalyst-state.js';
export interface Given {
    from?: string | undefined;
    to?: string | undefined;
    kf?: number | undefined;
    kr?: number | undefined;
    K?: number | undefined;
    factor?: number | undefined;
    unit?: Unit | undefined;
    clock?: Unit | undefined;
    initial?: number | undefined;
    time?: number | undefined;
    side?: Recipe['side'] | undefined;
    order?: Recipe['order'] | undefined;
    profile?: Profile | undefined;
}
export declare const plain: (s: string) => string;
export declare const isCatalysis: (s: string) => boolean;
/** A baseline is a legitimate model in its own right. A comparison of the
 * two uncatalysed rates ("four times slower") is not a catalyst multiplier. */
export declare function routeMode(s: string): 'on' | 'off' | undefined;
export declare function score(q: Inquiry): 0 | 3 | 4 | 5 | 6;
export declare function numeric(v: Given): boolean;
export declare function parse(s: string, zh: boolean, old?: Recipe): Given;
//# sourceMappingURL=catalyst-language.d.ts.map