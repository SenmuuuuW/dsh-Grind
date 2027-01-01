/** 「数据沿着箭头走过去」：方块从哪走到哪，走过时箭头上的字往哪让。 */
import { curveAt, findRoute, NODE_PAD, NOTE, NOTE_H, overlap, textWidth, type Area, type DiagramLayout, type EdgeCurve, type EdgeLabel, type Pt } from './layout.js'

/** 方块沿线走的起止位置：停在方框外面，不盖住框里的字。两框离得太近时，先让它压住一点框边（框里的字离边 14px），还不行就只在中间那一小段走。 */
export function tokenSpan(layout: DiagramLayout, route: Pick<EdgeCurve, 'a' | 'b' | 'c'>, from: string, to: string, width: number): readonly [number, number] {
  const clear = (id: string, t: number, over: number): boolean => {
    const box = layout.nodes.find((node) => node.id === id)
    const p = curveAt(route, t)
    const [hw, hh] = [width / 2 - over, 13 - over / 2]
    return !box || p.x + hw < box.x || p.x - hw > box.x + box.w || p.y + hh < box.y || p.y - hh > box.y + box.h
  }
  for (const over of [0, NODE_PAD / 2]) {
    let start = 0
    let end = 1
    while (start < 1 && !clear(from, start, over)) start += 0.02
    while (end > 0 && !clear(to, end, over)) end -= 0.02
    if (end - start >= 0.2) return [start, end]
  }
  return [0.25, 0.75]
}

export const TOKEN_H = 26
export const tokenWidth = (label: string): number => textWidth(label, 12.8) + 18
/** 方块走过时，箭头上的字往哪让：先顺着原来那一边挪远一点，不行就换到线的另一边。`undefined` 是没碰着，`null` 是没地方让，先不写。 */
export function stepAside(layout: DiagramLayout, index: number, send: { readonly from: string; readonly to: string; readonly label: string }): Pt | null | undefined {
  const route = findRoute(layout, send.from, send.to)
  const label = layout.edges[index]?.label
  if (!route || !label) return undefined
  const areaOf = ({ lines, at }: EdgeLabel, { x, y }: Pt = { x: 0, y: 0 }): Area => {
    const hw = Math.max(...lines.map((line) => textWidth(line, NOTE))) / 2
    return { left: at.x + x - hw, right: at.x + x + hw, top: at.y + y - NOTE, bottom: at.y + y + 4 + (lines.length - 1) * NOTE_H }
  }
  const width = tokenWidth(send.label)
  const [start, end] = tokenSpan(layout, route, send.from, send.to, width)
  const steps = Array.from({ length: 25 }, (_, i) => curveAt(route, start + ((end - start) * i) / 24))
  const swept = steps.map(({ x, y }): Area => ({ left: x - width / 2 - 2, right: x + width / 2 + 2, top: y - TOKEN_H / 2 - 2, bottom: y + TOKEN_H / 2 + 2 }))
  const hit = (area: Area): boolean => swept.some((one) => overlap(area, one))
  if (!hit(areaOf(label))) return undefined
  const free = (area: Area): boolean => area.left >= 0 && area.right <= layout.width && area.top >= 0 && area.bottom <= layout.height
    && !layout.nodes.some((box) => overlap(area, { left: box.x, right: box.x + box.w, top: box.y, bottom: box.y + box.h }))
    && !layout.edges.some((other, i) => i !== index && other.label && overlap(area, areaOf(other.label)))
  const { a, b } = layout.edges[index]!
  const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
  let [nx, ny] = [(b.y - a.y) / length, -(b.x - a.x) / length]
  const middle = curveAt(layout.edges[index]!, 0.5)
  const own = areaOf(label)
  if (((own.left + own.right) / 2 - middle.x) * nx + ((own.top + own.bottom) / 2 - middle.y) * ny < 0) [nx, ny] = [-nx, -ny]
  for (const side of [1, -1]) {
    for (let far = 2; far <= 90; far += 2) {
      const by = { x: Math.round(nx * side * far), y: Math.round(ny * side * far) }
      if (hit(areaOf(label, by))) continue
      if (free(areaOf(label, by))) return by
      break
    }
  }
  return null
}
