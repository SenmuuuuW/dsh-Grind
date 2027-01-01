/** 圈网上的图里的一块：图里没有字可对，只能给位置；没看过的图说不准东西在哪，不让圈。 */
import type { MarkAction, PictureAction } from './types.js'

export function pictureMark({ target, area }: MarkAction, { pick }: PictureAction, seenPick?: (pick: string) => boolean): string[] {
  if (!area) return [`"${target}" is a picture, so there are no words to circle: give the place as "area" (left, top, width and height in percent of the picture) and name the thing in "snippet"`]
  return seenPick && !seenPick(pick) ? [`you have not seen "${target}", so its parts cannot be marked; leave the mark out and say in words where to look`] : []
}
