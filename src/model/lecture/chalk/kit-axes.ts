/** 坐标轴、刻度和箭头的头。刻度最后写：和图上的字撞上了，就让开不写。 */
import { piecesOf, plainMath, SMALL } from '../labels.js'
import { textWidth, tidyStep } from '../layout.js'
import { shown } from './kit-expr.js'
import type { Pt, Range } from './kit-build.js'
import type { Box, Panel, Sheet, Written } from './kit-place.js'

/** 写给人看的字：`x^2`、`v_0` 排成上下标，`$…$` 拆掉。 */
export const wording = (text: string): string => plainMath(text.replace(/\$/g, '').replace(/([_^])([+−-]?\d{2,}|[+−-]\d)/g, '$1{$2}')
  .replace(/[\p{L}\p{N})]+(?:[_^](?:\{[^{}]*\}|[\p{L}\p{N}+−-]))+/gu, (one) => '$' + one + '$').replace(/\\[a-zA-Z]+(?:\{[^{}]*\})*/g, (one) => '$' + one + '$'))
export const widthOf = (text: string, size: number): number => piecesOf(text).reduce((sum, { text: one, shift }) => sum + textWidth(one, shift ? size * SMALL : size), 0)
export const hit = (a: Box, b: Box): number => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y))

/** 字压在几处线上。 */
export const crossed = (ink: readonly Pt[], box: Box): number => ink.filter(({ x, y }) => x > box.x - 1 && x < box.x + box.w + 1 && y > box.y + 1 && y < box.y + box.h - 1).length

export function head(tip: Pt, way: number, size = 9): string {
  const at = (turn: number): string => (tip.x - size * Math.cos(way + turn)).toFixed(1) + ' ' + (tip.y - size * Math.sin(way + turn)).toFixed(1)
  return 'M' + tip.x.toFixed(1) + ' ' + tip.y.toFixed(1) + 'L' + at(0.42) + 'L' + at(-0.42) + 'Z'
}

function ticks([low, high]: Range, room: number, least: number): number[] {
  const step = tidyStep((high - low) / Math.max(2, Math.floor(room / least))), first = Math.ceil(low / step - 1e-9)
  return Array.from({ length: Math.floor(high / step + 1e-9) - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(10)))
}

/** 两根轴从哪儿画到哪儿。 */
export function spine({ frame, px, x, y, w, h }: Panel): [Pt[], Pt[]] {
  const [x0, x1] = frame.x!, [y0, y1] = frame.y!
  const zero = px({ x: Math.min(x1, Math.max(x0, 0)), y: Math.min(y1, Math.max(y0, 0)) })
  return [[{ x, y: zero.y }, { x: x + w, y: zero.y }], [{ x: zero.x, y: y + h }, { x: zero.x, y }]]
}

export function axes({ frame, px, x, y, w, h }: Panel, texts: readonly Written[], solid: readonly Box[], ink: readonly Pt[]): Sheet[] {
  const out: Sheet[] = []
  const base = { id: frame.id + '!', owner: frame.id, tone: 'muted' as const }
  const [x0, x1] = frame.x!, [y0, y1] = frame.y!
  const zero = px({ x: Math.min(x1, Math.max(x0, 0)), y: Math.min(y1, Math.max(y0, 0)) })
  /** 头一个地方被占了就换第二个，都占了就不写。 */
  const mark = (text: string, ...spots: readonly Pt[]): void => {
    const tw = widthOf(text, 12)
    const spot = spots.find((at) => { const box = { x: at.x - tw / 2, y: at.y - 7, w: tw, h: 14 }; return !texts.some((one) => hit(one.box, box) > 2) && !solid.some((one) => hit(one, box) > 2) && !crossed(ink, box) })
    if (!spot) return
    out.push({ ...base, k: 'text', x: spot.x, y: spot.y + 4, text, size: 12, strong: false, halo: true })
  }
  const rule = (from: Pt, to: Pt): void => { out.push({ ...base, k: 'line', d: 'M' + from.x.toFixed(1) + ' ' + from.y.toFixed(1) + 'L' + to.x.toFixed(1) + ' ' + to.y.toFixed(1), dash: false, w: 0.6, fill: false, heads: [] }) }
  if (!frame.bare) {
    for (const v of ticks([x0, x1], w, 52)) {
      const at = px({ x: v, y: 0 }).x
      rule({ x: at, y }, { x: at, y: y + h })
      if (v !== 0 || y0 >= 0) mark(shown(v), { x: at, y: Math.min(y + h + 13, zero.y + 13) }, ...(zero.y < y + h - 1 ? [{ x: at, y: zero.y - 11 }] : []))
    }
    for (const v of ticks([y0, y1], h, 44)) {
      const at = px({ x: 0, y: v }).y, text = shown(v)
      rule({ x, y: at }, { x: x + w, y: at })
      if (v !== 0) mark(text, { x: Math.max(x - 7, zero.x - 7) - widthOf(text, 12) / 2, y: at })
    }
  }
  const line = { ...base, tone: 'ink' as const, k: 'line' as const, dash: false, w: 1.5, fill: false }
  out.push({ ...line, d: 'M' + x.toFixed(1) + ' ' + zero.y.toFixed(1) + 'H' + (x + w + 6).toFixed(1), heads: [head({ x: x + w + 12, y: zero.y }, 0, 8)] },
    { ...line, d: 'M' + zero.x.toFixed(1) + ' ' + (y + h).toFixed(1) + 'V' + (y - 4).toFixed(1), heads: [head({ x: zero.x, y: y - 10 }, -Math.PI / 2, 8)] })
  const name = (text: string, at: Pt): void => { if (text) out.push({ ...base, tone: 'ink', k: 'text', ...at, text, size: 13, strong: false, halo: true }) }
  const [xl, yl] = [wording(frame.xLabel), wording(frame.yLabel)]
  name(xl, { x: x + w - widthOf(xl, 13) / 2 + 10, y: Math.min(y + h, zero.y) + 31 })
  name(yl, { x: Math.max(widthOf(yl, 13) / 2 + 2, Math.min(x + w - widthOf(yl, 13) / 2, zero.x + 10 + widthOf(yl, 13) / 2)), y: y - 8 })
  return out
}
