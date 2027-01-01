/**
 * 示意图的镜头：图上的东西占多大，就凑多近看；字和点的名字让开线、让开彼此。只管看，不改导师摆的东西。纯函数。
 *
 * 一步步往上添东西时，新来的还在画面里，镜头就不动；放不下了才往后退，换了一批东西才重新对。
 */
import { BLOCK_R, endsOf, centreOf, cross, FRAME, lineNames, linesOf, nameOf, REACH, reach, rectOf, through, turned } from './scene.js'
import type { Placed, Places, Rect, ScenePart, Vec } from './scene.js'
import { pipeBodies, wareBox } from './ware.js'

/** 最多放大几倍。仪器画得细，经得起凑近；小画和牌子的大小不跟着放大，凑近了只会越隔越远。 */
const MOST = { ware: 1.9, drawn: 1.6, cards: 1.15 } as const
const mostOf = (parts: readonly ScenePart[]): number => (parts.some(({ is, look }) => is === 'ware' && look !== 'gone') ? MOST.ware : parts.some(({ is }) => is === 'thing' || is === 'box') ? MOST.cards : MOST.drawn)
/** 图四周留多少，图最扁多扁（高是宽的几成）。 */
const [EDGE, FLAT, TALL] = [4, 0.45, FRAME.h / FRAME.w]
export const WHOLE: Rect = { x: 0, y: 0, w: FRAME.w, h: FRAME.h }

const span = (dots: readonly Vec[]): Rect => {
  const [xs, ys] = [dots.map(({ x }) => x), dots.map(({ y }) => y)]
  const [x, y] = [Math.min(...xs), Math.min(...ys)]
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}
const around = (rects: readonly Rect[]): Rect => span(rects.flatMap(({ x, y, w, h }) => [{ x, y }, { x: x + w, y: y + h }]))
/** 一条横着拉满的地面、水面：只看它多高，不看它多长，不然主角永远放不大。 */
const isGround = ({ is, y, y2, x, x2, text, arrow }: ScenePart): boolean => is === 'line' && !text && !arrow && y !== undefined && y === y2 && Math.abs((x2 ?? 0) - (x ?? 0)) >= 50

/** 每样东西占着哪一块。`free`：没贴着别的东西、自己立着的字。 */
function bodies(parts: readonly ScenePart[], places: Places, tags: ReadonlyMap<string, Vec>, px: number): { readonly rect: Rect; readonly free: boolean }[] {
  const middle = parts.find(({ is, look }) => is === 'ware' && look !== 'gone')
  const names = lineNames(parts, places, px)
  return parts.flatMap((part) => {
    const as = (...rects: readonly Rect[]) => rects.map((rect) => ({ rect, free: part.is === 'text' && part.by === undefined }))
    if (part.look === 'gone' || part.port !== undefined || part.is === 'solid') return []
    if (middle && isGround(part)) return as({ x: places.get(middle.id)!.x, y: part.y!, w: 0, h: 0 })
    if (part.is === 'ware') return as(wareBox(part, places.get(part.id)!))
    if (part.is === 'pipe') return as(...pipeBodies(part, parts, places))
    if (part.is === 'line') {
      const ends = endsOf(part, parts, places, px)
      const [about, times] = [centreOf(part, places), part.around ?? 1]
      const name = names.get(part.id)
      return ends ? as(span(Array.from({ length: times }, (_, i) => ends.map((end) => turned(end, about, (360 / times) * i))).flat()), ...(name ? [name] : [])) : []
    }
    const at = tags.get(part.id) ?? places.get(part.id)
    if (!at) return []
    if (part.is === 'block') return as(span([{ x: at.x - BLOCK_R - REACH, y: at.y - BLOCK_R - REACH }, { x: at.x + BLOCK_R + REACH, y: at.y + BLOCK_R + REACH }]))
    const name = part.is === 'dot' && part.text ? [nameOf(part, places.get(part.id)!, px)] : []
    return as(rectOf(part, at, px), ...name)
  })
}

/** 标题一样的字，离图远远地写在最上面或最下面，中间空一大截：往图这边收。一起收，谁上谁下不变。 */
export function gathered(parts: readonly ScenePart[], places: Places, px: number): Places {
  const all = bodies(parts, places, new Map(), px)
  const drawn = all.filter(({ free }) => !free).map(({ rect }) => rect)
  if (drawn.length === 0 || all.length === drawn.length) return places
  const body = around(drawn)
  const own = parts.filter(({ is, by, look }) => is === 'text' && by === undefined && look !== 'gone').map((part) => ({ id: part.id, rect: rectOf(part, places.get(part.id)!, px) }))
  const out = new Map(places)
  const pull = (group: typeof own, gap: number, way: 1 | -1): void => { if (group.length > 0 && gap > EDGE) for (const { id } of group) { const at = places.get(id)!; out.set(id, { ...at, y: at.y + (gap - EDGE) * way }) } }
  const above = own.filter(({ rect }) => rect.y + rect.h <= body.y)
  const below = own.filter(({ rect }) => rect.y >= body.y + body.h)
  pull(above, body.y - Math.max(...above.map(({ rect }) => rect.y + rect.h)), 1)
  pull(below, Math.min(...below.map(({ rect }) => rect.y)) - body.y - body.h, -1)
  return out
}

const holds = (view: Rect, body: Rect): boolean => body.x >= view.x - 0.01 && body.y >= view.y - 0.01 && body.x + body.w <= view.x + view.w + 0.01 && body.y + body.h <= view.y + view.h + 0.01
/** 镜头对着哪一块。`held`：上一步对着的那一块。`more`：另外还要装下的，比如写在膜外头的名字。图只会越来越高，不会一步高一步矮。 */
export function fitted(parts: readonly ScenePart[], places: Places, tags: ReadonlyMap<string, Vec>, px: number, held?: Rect, more: readonly Rect[] = []): Rect {
  const rects = [...bodies(parts, places, tags, px).map(({ rect }) => rect), ...more]
  if (rects.length === 0) return held ?? WHOLE
  const body = around(rects)
  const w = Math.max(body.w + EDGE * 2, (body.h + EDGE * 2) / TALL, FRAME.w / mostOf(parts))
  if (held && w > held.w * 0.72 && holds(held, { x: body.x - 1, y: body.y - 1, w: body.w + 2, h: body.h + 2 })) return held
  const h = w * Math.min(TALL, Math.max(FLAT, held ? held.h / held.w : 0, (body.h + EDGE * 2) / w))
  return { x: body.x + body.w / 2 - w / 2, y: body.y + body.h / 2 - h / 2, w, h }
}

/** 点的名字写在它的哪一边：先照原来的，那里有线穿过、有别的名字，就换一边。立体图形自己的顶点不动。 */
export function dotsClear(parts: readonly ScenePart[], places: Places, px: number): Places {
  const named = parts.filter(({ is, text, port, look }) => is === 'dot' && text !== undefined && port === undefined && look !== 'gone')
  const lines = linesOf(parts, places, px)
  if (named.length === 0) return places
  const out = new Map(places)
  const fixed = (part: ScenePart): boolean => part.of !== undefined || part.turn !== undefined
  const taken = named.filter(fixed).map((part) => nameOf(part, places.get(part.id)!, px))
  const marks = named.filter((part) => part.of === undefined).map(({ id }) => { const { x, y } = places.get(id)!; const r = 4 / px; return { id, rect: { x: x - r, y: y - r, w: r * 2, h: r * 2 } } })
  for (const part of named) {
    if (fixed(part)) continue
    const at: Placed = places.get(part.id)!
    const cost = (way: number, i: number): number => {
      const rect = nameOf(part, { ...at, hands: [way] }, px)
      const hit = lines.reduce((sum, line) => sum + through(line, rect), 0)
      return (i === 0 ? 0 : 0.3) + hit + [...taken, ...marks.flatMap((one) => (one.id === part.id ? [] : [one.rect]))].reduce((sum, one) => sum + cross(one, rect), 0) * 3
    }
    const ways = [at.hands[0] ?? -45, -45, -135, 45, 135, -90, 180, 0, 90]
    const costs = ways.map(cost)
    const way = ways[costs.reduce((best, one, i) => (one < costs[best]! - 1e-9 ? i : best), 0)]!
    out.set(part.id, { ...at, hands: [way] })
    taken.push(nameOf(part, { ...at, hands: [way] }, px))
  }
  return out
}
