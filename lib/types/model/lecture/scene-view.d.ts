import type { Places, Rect, ScenePart, Vec } from './scene.js';
export declare const WHOLE: Rect;
/** 标题一样的字，离图远远地写在最上面或最下面，中间空一大截：往图这边收。一起收，谁上谁下不变。 */
export declare function gathered(parts: readonly ScenePart[], places: Places, px: number): Places;
/** 镜头对着哪一块。`held`：上一步对着的那一块。`more`：另外还要装下的，比如写在膜外头的名字。图只会越来越高，不会一步高一步矮。 */
export declare function fitted(parts: readonly ScenePart[], places: Places, tags: ReadonlyMap<string, Vec>, px: number, held?: Rect, more?: readonly Rect[]): Rect;
/** 点的名字写在它的哪一边：先照原来的，那里有线穿过、有别的名字，就换一边。立体图形自己的顶点不动。 */
export declare function dotsClear(parts: readonly ScenePart[], places: Places, px: number): Places;
//# sourceMappingURL=scene-view.d.ts.map