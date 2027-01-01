/** 学习者用笔写在白板上的字，搬到提问的手写板上：眼前这一块板上看得见的都算，写在旁边的那样板书也带上。 */
import { boundsOf, middle } from '../lecture/circle/shape.js'
import { readItem } from '../lecture/circle/read.js'
import { along, cut, rectOf } from '../lecture/circle/spots.js'
import type { Names } from '../lecture/circle/spots.js'
import { brought } from './ink.js'
import type { Stroke } from './ink.js'

/** `text`：在板上打的字，直接放进提问的框里。 */
export interface Written { readonly strokes: readonly Stroke[]; readonly text?: string | undefined }

const EVERY = 5
const MOST_DOTS = 260
const WIDE = 760
const LONG = 90

export function writtenOn(board: Element | null, names: Names): { readonly written: Written; readonly words: string | undefined } | null {
  if (!board) return null
  const pane = rectOf(board)
  const seen = (at: { readonly y: number }): boolean => at.y >= pane.y && at.y <= pane.y + pane.h
  const strokes = [...board.querySelectorAll<SVGPathElement>('g[data-jot] > .dt2-jot-stroke[data-kind="pen"]')].flatMap((path) => {
    const dots = along(path, Math.min(MOST_DOTS, Math.max(2, Math.ceil((path.getTotalLength?.() ?? 0) / EVERY))))
    return dots.length > 0 && seen(middle(boundsOf(dots))) ? [{ path, dots }] : []
  })
  const typed = [...board.querySelectorAll<HTMLElement>('.dt2-jot-text[data-jot]')].filter((el) => seen(middle(rectOf(el))))
  if (strokes.length === 0 && typed.length === 0) return null
  // 写的字各自放在挨着的那样板书里，数哪一样旁边写得最多
  const near = new Map<Element, number>()
  for (const el of [...strokes.map(({ path }) => path), ...typed]) { const item = el.closest('[data-at]'); if (item) near.set(item, (near.get(item) ?? 0) + 1) }
  const item = [...near].sort((a, b) => b[1] - a[1])[0]?.[0]
  const box = item && rectOf(item)
  const words = item && box ? readItem(item, { kind: 'text', box, has: () => true }, names)?.words : undefined
  const text = typed.map((el) => el.innerText.trim()).filter((line) => line !== '').join('\n')
  return { written: { strokes: brought(strokes.map(({ dots }) => dots), Math.min(WIDE, pane.w - 60)), ...(text ? { text } : {}) }, words: words && cut(words, LONG) }
}
