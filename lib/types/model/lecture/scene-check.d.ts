import type { GrowAction, ScenePart } from './scene.js';
/** 这几样东西能不能加到图上。没问题就是空的。 */
export declare function checkGrow(before: readonly ScenePart[], action: Pick<GrowAction, 'add' | 'change' | 'spread' | 'clear'>): string[];
//# sourceMappingURL=scene-check.d.ts.map