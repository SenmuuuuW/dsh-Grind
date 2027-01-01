/** 示意图里的化学键：从同一点伸出三根以上、名字都是基团的线。照化学书画：基团写在键的末端，朝前的是实楔形，朝后的是虚楔形。 */
import type { ScenePart, Vec } from './scene.js';
export type Reach = 'near' | 'far' | 'flat';
export interface Bond {
    readonly hub: Vec;
    readonly reach: Reach; /** 哪一头挨着中心。 */
    readonly from: 'start' | 'end';
}
export interface Bonds {
    readonly bonds: ReadonlyMap<string, Bond>; /** 中心没写是什么、又正好四根键的，是碳。 */
    readonly carbons: readonly Vec[];
}
export declare function bondsOf(parts: readonly ScenePart[], ends: (part: ScenePart) => readonly [Vec, Vec] | undefined): Bonds;
//# sourceMappingURL=bonds.d.ts.map