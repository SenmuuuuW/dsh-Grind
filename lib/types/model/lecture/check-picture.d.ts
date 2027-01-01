/** 圈网上的图里的一块：图里没有字可对，只能给位置；没看过的图说不准东西在哪，不让圈。 */
import type { MarkAction, PictureAction } from './types.js';
export declare function pictureMark({ target, area }: MarkAction, { pick }: PictureAction, seenPick?: (pick: string) => boolean): string[];
//# sourceMappingURL=check-picture.d.ts.map