/** 函数图上曲线的名字写在哪：不压着线，也不压着点。点的标签再躲开它们。 */
import { fnName } from '../../../model/lecture/fn-name.js'
export { fnName }
import { piecesOf, plainMath, SMALL } from '../../../model/lecture/labels.js'
import type { PlotLayout, Pt } from '../../../model/lecture/layout.js'

export interface Area { readonly left: number; readonly right: number; readonly top: number; readonly bottom: number }
export type Anchor = 'start' | 'middle' | 'end'
export interface Name { readonly x: number; readonly y: number; readonly anchor: 'start' | 'end'; readonly area: Area }

/** 一行字占多大地方。只是估的，宽一点没关系。 */
export function areaOf(x: number, y: number, anchor: Anchor, text: string): Area {
  const width = piecesOf(text).reduce((all, piece) => all + Array.from(piece.text).reduce((sum, ch) => sum + (/[\u2e80-\uffef]/.test(ch) ? 14 : 7.6), 0) * (piece.shift === 0 ? 1 : SMALL), 0)
  const left = x - (anchor === 'end' ? width : anchor === 'middle' ? width / 2 : 0)
  return { left, right: left + width, top: y - 13, bottom: y + 5 }
}
export const dotArea = ({ x, y }: Pt): Area => ({ left: x - 9, right: x + 9, top: y - 9, bottom: y + 9 })
export const hits = (box: Area, others: readonly Area[]): number => others.filter((o) => o.left < box.right && o.right > box.left && o.top < box.bottom && o.bottom > box.top).length
/** 有多少截线从这块地方穿过去。 */
export const crossed = ({ points, extra }: PlotLayout, box: Area): number =>
  [points, ...extra.map((one) => one.points)].reduce((sum, line) => sum + line.filter((p) => p && p.x > box.left - 3 && p.x < box.right + 3 && p.y > box.top - 3 && p.y < box.bottom + 3).length, 0)

/** 后来加的那几条，名字跟在线的右头，上下留在框里。几条线在右边收拢、挤不下时，名字沿着自己这条线往回挪。 */
export function endName(plot: PlotLayout, points: readonly (Pt | null)[], text: string, taken: readonly Area[] = []): Name | undefined {
  const end = points.findLast((point) => point !== null)
  if (!end) return undefined
  const { frame } = plot
  const at = (by: Pt, x: number, offset: number, anchor: 'start' | 'end'): Name => {
    const y = Math.min(frame.bottom - 8, Math.max(frame.top + 14, by.y + offset))
    return { x, y, anchor, area: areaOf(x, y, anchor, text) }
  }
  // 名字和自己的线中间隔着别的线，看起来就成了那条线的名字
  const others = [plot.points, ...plot.extra.map((one) => one.points)].filter((line) => line !== points)
  const apart = ({ area }: Name, by: Pt): number => {
    const [low, high] = area.bottom < by.y ? [area.bottom, by.y - 2] : [by.y + 2, area.top]
    return others.some((line) => line.some((p) => p && p.x > area.left && p.x < area.right && p.y > low && p.y < high)) ? 8 : 0
  }
  const zero = plot.toY(0)
  const onAxis = ({ area }: Name): number => (area.top < zero && area.bottom > zero ? 6 : 0)
  const costOf = (name: Name, by: Pt): number => crossed(plot, name.area) + hits(name.area, taken) * 40 + apart(name, by) + onAxis(name)
  const right = Math.min(end.x, frame.right) - 6
  let best = at(end, right, -10, 'end'), cost = costOf(best, end)
  const weigh = (name: Name, by: Pt, far = 0): void => { const next = costOf(name, by) + far; if (next < cost) { best = name; cost = next } }
  // 右端的字可能正好压住另一条曲线。优先原位，再试本条线下方，最后才离开线端。
  for (const offset of [19, -30, 39, -50, 59]) if (cost) weigh(at(end, right, offset, 'end'), end)
  if (cost <= 6) return best
  const wide = best.area.right - best.area.left
  for (let i = points.length - 1; i >= 0; i -= 3) {
    const by = points[i]
    if (!by || by.y < frame.top || by.y > frame.bottom) continue
    const far = 1 + (end.x - by.x) / 60
    for (const offset of [-10, 19]) {
      if (by.x + 8 + wide < frame.right) weigh(at(by, by.x + 8, offset, 'start'), by, far)
      if (by.x - 8 - wide > frame.left) weigh(at(by, by.x - 8, offset, 'end'), by, far)
    }
  }
  return best
}
/** 整张图的名字：先写左上角，那里有线、有点，就换到空的角上。`still`：正让人猜这条线怎么走，名字一挪就说漏了，不挪。 */
export function titleName(plot: PlotLayout, text: string, others: readonly Area[], still = false): Name {
  const { left, right, top, bottom } = plot.frame
  const at = (x: number, y: number, anchor: 'start' | 'end'): Name => ({ x, y, anchor, area: areaOf(x, y, anchor, text) })
  const first = at(left + 10, top + 14, 'start')
  if (still) return first
  // 写在下面的时候，不压着横轴那条线
  const [zero, floor] = [plot.toY(0), bottom - 10]
  const low = zero <= bottom && zero > bottom - 40 ? zero - 10 : floor
  const cost = ({ area }: Name): number => hits(area, others) * 200 + crossed(plot, area)
  return [first, at(right - 6, top + 14, 'end'), at(left + 10, low, 'start'), at(right - 6, low, 'end')].reduce((best, one) => (cost(one) < cost(best) ? one : best))
}
/** 导师自己起的名字。写的是一条式子（`y=2-x`），就和程序写的排成一样。 */
export function ownName(label: string): string {
  const plain = plainMath(label)
  const equation = /^([a-zA-Z](?:\([a-zA-Z]\))?)\s*=\s*([^=\u2e80-\uffef,;]+)$/.exec(plain)
  return equation === null || /[a-z]{4,}|\s[a-z]{2,}\s/i.test(equation[2]!) ? plain : fnName(equation[2]!.trim(), equation[1])
}
/** 「曲线 y=x²」就是主线的名字；「y=x³ 与 y=4x 围成的图形」说的是整张图。 */
const namesMain = (label: string): boolean => (label.includes('=') ? /^[\u2e80-\uffef\s：:]*[a-zA-Z]\w?(?:\([a-zA-Z]\))?\s*=[^=\u2e80-\uffef]+$/.test(plainMath(label).trim()) : label.includes('('))
/** 图上有好几条线，起的名字说的又只是一条（「酶量 1 份：Vmax=10」）：它就是主线的名字，要写在主线旁边。说的是整张图的，还写在角上。 */
export const titlesOne = (label: string): boolean => !/[与和、及]|两|三条|几条|对比|比较|围成|之间|面积|区域|前后|变化|关系|不同|各自|曲线族|\b(?:and|vs|versus|between|compar\w*|area|region|different|curves)\b/i.test(label)
/** 图上还有别的线，整张图的名字又没说主线是哪条，主线自己也得有个名字。 */
export function mainName({ fn, label, yLabel }: { readonly fn: string; readonly label?: string | undefined; readonly yLabel?: string | undefined }): string | undefined {
  const y = yLabel === undefined ? 'y' : plainMath(yLabel).trim()
  return label === undefined || namesMain(label) || fn.length > 24 || /^\s*through\b/i.test(fn) || !/^[a-zA-Z](?:\([a-zA-Z]\))?$/.test(y) ? undefined : fnName(fn, y)
}
/** 涂色那块的字：离这块最近、不压线也不压别的字的地方。 */
export function areaName(plot: PlotLayout, home: Pt, text: string, taken: readonly Area[]): Pt {
  const half = areaOf(0, 0, 'start', text).right / 2
  const { left, right, top, bottom } = plot.frame
  const zero = plot.toY(0)
  const cost = ({ x, y }: Pt): number => {
    const box = areaOf(x, y, 'middle', text)
    return crossed(plot, box) * 60 + hits(box, taken) * 400 + (box.top < zero && box.bottom > zero ? 60 : 0) + Math.hypot((x - home.x) * 0.7, y - home.y)
  }
  let best = { x: Math.max(left + half, Math.min(right - half, home.x)), y: Math.max(top + 14, Math.min(bottom - 6, home.y)) }
  for (let y = top + 14; y <= bottom - 6; y += 7) for (let x = left + half; x <= right - half + 0.1; x += 12) if (cost({ x, y }) < cost(best)) best = { x, y }
  return best
}
