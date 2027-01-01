/**
 * 实验仪器：烧瓶、冷凝管、温度计、电极这些。导师只写「哪一件、接在谁的哪个口上」，摆在哪由这里算，
 * 所以同一套东西能搭出蒸馏、滴定、制气、原电池，不用一张张预先画好。会动的东西（车、人、船）也在这里，轮子着地的地方都有名字，受力画得准。样子在 `client/lecture/views/scene-ware.tsx`。
 */
import type { Places, Rect, ScenePart, Vec } from './scene.js'

export const WARES = ['flask', 'distilling-flask', 'conical-flask', 'beaker', 'test-tube', 'bottle', 'cylinder', 'trough',
  'condenser', 'adapter', 'thermometer', 'burner', 'burette', 'funnel', 'separating-funnel', 'rod', 'bike', 'cyclist', 'car', 'cart', 'person', 'boat'] as const
export type Ware = (typeof WARES)[number]
/** 车、人、船：平时朝右，`turn: 180` 是掉头朝左，不是翻过来。 */
export const MOVERS: ReadonlySet<Ware> = new Set(['bike', 'cyclist', 'car', 'cart', 'person', 'boat'])
/** 里面的东西是什么颜色。`clear` 是无色的，照样看得见液面。 */
export const LIQUIDS = ['clear', 'blue', 'green', 'yellow', 'orange', 'red', 'pink', 'purple', 'brown', 'white'] as const
export type Liquid = (typeof LIQUIDS)[number]

type Spot = readonly [number, number]
interface Spec {
  /** 身上有名字的地方，从正中间量起，一格就是画布的一格。 */
  readonly ports: Readonly<Record<string, Spot>>
  /** 接到别人身上时，自己的哪个地方对上去。 */
  readonly joint: Spot
  /** 占着的地方：左、上、右、下。 */
  readonly box: readonly [number, number, number, number]
  /** 装东西的那一截，上到哪、下到哪。 */
  readonly hold?: Spot
  /** 平时就斜着放。 */
  readonly turn?: number
}
const SPECS: Readonly<Record<Ware, Spec>> = {
  flask: { ports: { mouth: [0, -15.5], neck: [0, -9], liquid: [0, 10], bottom: [0, 15.5] }, joint: [0, -15.5], box: [-8.5, -15.5, 8.5, 15.5], hold: [-1, 15.5] },
  'distilling-flask': { ports: { mouth: [0, -15.5], neck: [0, -9], arm: [13.7, -4.5], liquid: [0, 10], bottom: [0, 15.5] }, joint: [0, -15.5], box: [-8.5, -15.5, 8.5, 15.5], hold: [-1, 15.5] },
  'conical-flask': { ports: { mouth: [0, -8], liquid: [0, 5], bottom: [0, 8] }, joint: [0, -6.2], box: [-7.6, -8, 7.6, 8], hold: [-4.6, 8] },
  beaker: { ports: { mouth: [0, -7.5], left: [-3.6, 4.6], right: [3.6, 4.6], liquid: [0, 3], bottom: [0, 7.5] }, joint: [0, -5.5], box: [-7.4, -7.5, 7.2, 7.5], hold: [-7.5, 7.5] },
  'test-tube': { ports: { mouth: [0, -10], liquid: [0, 7], bottom: [0, 10] }, joint: [0, -10], box: [-2.6, -10, 2.6, 10], hold: [-10, 10] },
  bottle: { ports: { mouth: [0, -7.5], air: [0, -2.5], liquid: [0, 5], bottom: [0, 7.5] }, joint: [0, -7.5], box: [-5, -7.5, 5, 7.5], hold: [-5, 7.5] },
  cylinder: { ports: { mouth: [0, -11], liquid: [0, 6], bottom: [0, 11] }, joint: [0, -9], box: [-4.2, -11, 4.2, 11], hold: [-10, 9.2] },
  trough: { ports: { left: [-7, 2.5], right: [7, 2.5], liquid: [0, 1.5], bottom: [0, 5] }, joint: [0, 1.5], box: [-14, -5, 14, 5], hold: [-5, 5] },
  condenser: { ports: { top: [-19, 0], out: [19, 0], tube: [5, 0], jacket: [-3, 1.9], 'water-in': [9, 5.9], 'water-out': [-9, -5.9] }, joint: [-19, 0], box: [-19, -4, 19, 4], hold: [-2.9, 2.9], turn: 22 },
  adapter: { ports: { top: [-3.6, -2.2], out: [3.2, 5.4] }, joint: [-3.6, -2.2], box: [-3.6, -3, 4, 5.4] },
  thermometer: { ports: { top: [0, -13.5], bulb: [0, 12.3] }, joint: [0, 12.3], box: [-1.4, -13.5, 1.4, 13.6], hold: [-11.5, 11.2] },
  burner: { ports: { flame: [0, -7.5], bottom: [0, 5] }, joint: [0, -7.5], box: [-4.8, -7.5, 4.8, 5], hold: [0, 5] },
  burette: { ports: { mouth: [0, -18], tip: [0, 18], tap: [0, 14.5] }, joint: [0, 18], box: [-1.9, -18, 1.9, 18], hold: [-17, 11.5] },
  funnel: { ports: { mouth: [0, -8], tip: [0, 8] }, joint: [0, 4], box: [-6, -8, 6, 8], hold: [-8, -1] },
  'separating-funnel': { ports: { mouth: [0, -12], tap: [0, 4.4], tip: [0, 12] }, joint: [0, 7], box: [-4.8, -12, 4.8, 12], hold: [-9.6, 2.6] },
  rod: { ports: { top: [0, -9], surface: [1.1, 4], bottom: [0, 9] }, joint: [0, 9], box: [-1.1, -9, 1.1, 9], hold: [-9, 9] },
  bike: { ports: { rear: [-10, 9.5], front: [10, 9.5], 'rear-hub': [-10, 4], 'front-hub': [10, 4], saddle: [-4.2, -6.2], bars: [6.4, -7.6], center: [0, 0] }, joint: [0, 9.5], box: [-15.5, -8, 15.5, 9.5] },
  cyclist: { ports: { rear: [-10, 9.5], front: [10, 9.5], 'rear-hub': [-10, 4], 'front-hub': [10, 4], head: [5.2, -23], center: [-0.6, -9] }, joint: [0, 9.5], box: [-15.5, -23.4, 15.5, 9.5] },
  car: { ports: { rear: [-10, 7.2], front: [10, 7.2], back: [-17, 0.5], nose: [17, 0.5], roof: [0, -7.8], center: [0, 0] }, joint: [0, 7.2], box: [-17, -7.8, 17, 7.2] },
  cart: { ports: { left: [-9, -1.5], right: [9, -1.5], top: [0, -5], bottom: [0, 5], center: [0, -1.5] }, joint: [0, 5], box: [-9, -5, 9, 5] },
  person: { ports: { head: [0.3, -10.5], shoulder: [0, -5], hand: [4.6, -1.2], feet: [0, 10.5], center: [0, 0] }, joint: [0, 10.5], box: [-2.8, -10.5, 4.8, 10.5] },
  boat: { ports: { left: [-14, 0.5], right: [14, 0.5], deck: [-1, -5], bottom: [0, 6.5], center: [0, 2] }, joint: [0, 3], box: [-14, -5, 14, 6.5] },
}
export const portsOf = (ware: Ware): readonly string[] => Object.keys(SPECS[ware].ports)
export const holdOf = (ware: Ware): Spot | undefined => SPECS[ware].hold
/** 掉了头，朝左。 */
export const mirrored = ({ ware, turn }: ScenePart): boolean => ware !== undefined && MOVERS.has(ware) && Math.abs(turn ?? 0) === 180
export const wareTurn = (part: ScenePart): number => (mirrored(part) ? 0 : part.turn ?? (part.ware && SPECS[part.ware].turn) ?? 0)
/** `r` 是最长那边的一半，不写就是平常大小。 */
export function wareScale({ ware, r }: ScenePart): number {
  if (!ware || r === undefined) return 1
  const [x0, y0, x1, y1] = SPECS[ware].box
  return (r * 2) / Math.max(x1 - x0, y1 - y0)
}
/** 自己身上的一个地方，在画布上离正中间多远。 */
export function wareSpot(part: ScenePart, [right, y]: Spot): Vec {
  const x = mirrored(part) ? -right : right
  const [way, k] = [(wareTurn(part) * Math.PI) / 180, wareScale(part)]
  return { x: (x * Math.cos(way) - y * Math.sin(way)) * k, y: (x * Math.sin(way) + y * Math.cos(way)) * k }
}
const plus = (a: Vec, b: Vec, sign = 1): Vec => ({ x: a.x + b.x * sign, y: a.y + b.y * sign })
/** 这件仪器的正中间在哪；身上一个口在哪。 */
export function wareAt(part: ScenePart, known: Places): Vec {
  const host = part.on === undefined ? undefined : known.get(part.on)
  return host && part.ware ? plus(host, wareSpot(part, SPECS[part.ware].joint), -1) : { x: part.x ?? 50, y: part.y ?? 35 }
}
export function portAt(body: ScenePart | undefined, at: Vec | undefined, port: string): Vec {
  const spot = body?.ware ? SPECS[body.ware].ports[port] : undefined
  return body && at && spot ? plus(at, wareSpot(body, spot)) : { x: 50, y: 35 }
}
/** 口朝哪边开：水从哪边进来、箭头从哪边指过去。 */
export function outward(port: ScenePart | undefined, parts: readonly ScenePart[]): Vec | undefined {
  const body = port?.port === undefined ? undefined : parts.find(({ id }) => id === port.of)
  const spot = body?.ware ? SPECS[body.ware].ports[port!.port!] : undefined
  if (!body || !spot) return undefined
  if (MOVERS.has(body.ware!)) return { x: Math.abs(spot[0]) > 8 && spot[1] < 7 ? Math.sign(spot[0]) * (mirrored(body) ? -1 : 1) : 0, y: Math.abs(spot[0]) > 8 && spot[1] < 7 ? 0 : spot[1] > 5 ? 1 : -1 }
  const [x, y] = /^water/.test(port!.port!) ? [0, Math.sign(spot[1])] : Math.abs(spot[0]) > 1 && Math.abs(spot[0]) > Math.abs(spot[1]) ? [Math.sign(spot[0]), 0] : [0, Math.sign(spot[1]) || -1]
  const way = (wareTurn(body) * Math.PI) / 180
  return { x: x * Math.cos(way) - y * Math.sin(way), y: x * Math.sin(way) + y * Math.cos(way) }
}
/** 占多大一块（斜着的按转过以后算）。 */
export function wareBox(part: ScenePart, at: Vec): Rect {
  const [x0, y0, x1, y1] = part.ware ? SPECS[part.ware].box : [-5, -5, 5, 5]
  const spots = ([[x0, y0], [x1, y0], [x0, y1], [x1, y1]] as const).map((spot) => plus(at, wareSpot(part, spot)))
  const [xs, ys] = [spots.map(({ x }) => x), spots.map(({ y }) => y)]
  const [x, y] = [Math.min(...xs), Math.min(...ys)]
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y }
}
/** 别的字要躲开的地方。斜着的冷凝管拆成一小截一小截，不拿一整个大方块去挡。 */
export function wareBodies(part: ScenePart, at: Vec): Rect[] {
  if (part.ware !== 'condenser') return [wareBox(part, at)]
  return Array.from({ length: 9 }, (_, i) => { const { x, y } = plus(at, wareSpot(part, [-17 + i * 4.25, 0])); const half = 3.2 * wareScale(part); return { x: x - half, y: y - half, w: half * 2, h: half * 2 } })
}

/** 一件仪器，加上它身上能接东西的口。名字单拿出来，由程序挑空的一边写。 */
export function openedWare(part: ScenePart): ScenePart[] {
  const { id, ware, text, look } = part
  if (!ware) return [part]
  return [{ ...part, text: undefined }, ...portsOf(ware).map((port): ScenePart => ({ id: `${id}-${port}`, is: 'dot', of: id, port })),
    ...(text ? [{ id: `${id}-name`, is: 'text' as const, of: id, by: id, text, look: look === 'faint' ? look : undefined }] : [])]
}

/** 一只杯子里插了好几样，导师都写「插在液体里」：导管、盐桥靠它要去的那边，电极靠另一边，不叠在一起。 */
export function arranged(parts: readonly ScenePart[], places: Places): readonly ScenePart[] {
  const change = new Map<string, Partial<ScenePart>>()
  for (const cup of parts) {
    if ((cup.ware !== 'beaker' && cup.ware !== 'trough') || cup.look === 'gone') continue
    const deep = `${cup.id}-liquid`
    const inside = (ref: string | undefined): boolean => ref !== undefined && [deep, `${cup.id}-left`, `${cup.id}-right`].includes(ref)
    const users = parts.filter(({ is, on, from, to, look }) => look !== 'gone' && ((is === 'ware' && inside(on)) || (is === 'pipe' && (inside(from) || inside(to)))))
    const spots = new Set(users.map(({ is, on, from, to }) => (is === 'ware' ? on : inside(from) ? from : to)))
    if (users.length < 2 || spots.size === users.length) continue
    const here = places.get(cup.id)!.x
    const pipes = users.filter(({ is }) => is === 'pipe')
    const far = pipes[0] && places.get((inside(pipes[0].from) ? pipes[0].to : pipes[0].from) ?? '')?.x
    const toRight = far === undefined ? false : far > here
    for (const pipe of pipes) change.set(pipe.id, { ...change.get(pipe.id), ...(inside(pipe.from) ? { from: `${cup.id}-${toRight ? 'right' : 'left'}` } : { to: `${cup.id}-${toRight ? 'right' : 'left'}` }) })
    const rest = users.filter(({ is }) => is !== 'pipe')
    const order = pipes.length > 0 ? [toRight ? 'left' : 'right', 'liquid'] : ['left', 'right', 'liquid']
    if (rest.length <= order.length) rest.forEach(({ id }, i) => change.set(id, { on: `${cup.id}-${order[i]!}` }))
  }
  return change.size === 0 ? parts : parts.map((part) => { const next = change.get(part.id); return next ? { ...part, ...next } : part })
}

const NARROW: ReadonlySet<Ware> = new Set(['flask', 'distilling-flask', 'conical-flask', 'bottle', 'test-tube'])
const UP = /-(?:mouth|liquid|air|neck|left|right|bottom)$/
/** 导管、盐桥怎么走：从瓶口往上出来，横过去，再往下伸进另一个瓶子；瓶子倒扣着，就从下面绕进去。 */
export function pipeRoute(part: ScenePart, parts: readonly ScenePart[], places: Places): Vec[] {
  const [start, end] = [part.from, part.to].map((id) => (id === undefined ? undefined : places.get(id)))
  if (!start || !end) return []
  const hostOf = (id: string | undefined): ScenePart | undefined => { const port = parts.find((one) => one.id === id); return parts.find((one) => one.id === port?.of) }
  const [from, to] = [hostOf(part.from), hostOf(part.to)]
  const others = (host: ScenePart | undefined): boolean => host !== undefined && parts.some((one) => one.id !== part.id && one.look !== 'gone' && ((one.is === 'pipe' && (hostOf(one.from) === host || hostOf(one.to) === host)) || (one.is === 'ware' && one.on === `${host.id}-mouth`)))
  // 同一个口上不止一根管：来的靠来的那边，走的靠走的那边，插着漏斗、温度计的让到旁边。大口的烧杯不用让
  const right = end.x < start.x ? -1 : 1
  const beside = (at: Vec, id: string | undefined, host: ScenePart | undefined, way: number): Vec => (host && NARROW.has(host.ware!) && UP.test(id ?? '') && others(host) ? { x: at.x + way * 1.35, y: at.y + (/-mouth$/.test(id ?? '') ? 3 : 0) } : { x: at.x, y: at.y })
  const [a, b] = [beside(start, part.from, from, right), beside(end, part.to, to, -right)]
  const topOf = (host: ScenePart | undefined, at: Vec): number => { const spot = host && places.get(host.id); return spot ? wareBox(host, spot).y : at.y }
  // 管口朝旁边的（斜着加热的试管），先顺着管口横出来
  const level = from !== undefined && Math.abs(Math.sin((wareTurn(from) * Math.PI) / 180)) > 0.6 && from.ware !== 'condenser'
  const over = level ? a.y : Math.min(topOf(from, a), topOf(to, b)) - 4
  const upside = to !== undefined && Math.abs(wareTurn(to)) === 180
  if (upside) {
    const box = wareBox(to, places.get(to.id)!)
    const side = a.x < b.x ? box.x - 4 : box.x + box.w + 4
    const low = box.y + box.h + 2.2
    return [a, { x: a.x, y: over }, { x: side, y: over }, { x: side, y: low }, { x: b.x, y: low }, { x: b.x, y: box.y + box.h - 3 }]
  }
  // 从旁边的口出来的，先横着走
  if ((level || !UP.test(part.from ?? '')) && b.y > a.y + 2) return [a, { x: b.x, y: a.y }, b]
  return [a, { x: a.x, y: over }, { x: b.x, y: over }, b]
}

/** 导管占着的地方，名字要躲开。 */
export function pipeBodies(part: ScenePart, parts: readonly ScenePart[], places: Places): Rect[] {
  const route = pipeRoute(part, parts, places)
  return route.slice(1).map((to, i) => { const from = route[i]!; return { x: Math.min(from.x, to.x) - 1.2, y: Math.min(from.y, to.y) - 1.2, w: Math.abs(to.x - from.x) + 2.4, h: Math.abs(to.y - from.y) + 2.4 } })
}

/** 一条竖线从瓶口进去，又从瓶底捅出来：插在里面的东西该用一根棒。 */
export function pierced(line: ScenePart, parts: readonly ScenePart[], places: Places): string | undefined {
  const { is, x, y, x2, y2 } = line
  if (is !== 'line' || x === undefined || y === undefined || x2 === undefined || y2 === undefined || Math.abs(x2 - x) > Math.abs(y2 - y) * 0.4) return undefined
  return parts.find((part) => {
    const at = part.is === 'ware' && part.look !== 'gone' && VESSELS.has(part.ware!) ? places.get(part.id) : undefined
    if (!at) return false
    const box = wareBox(part, at)
    const middle = (x + x2) / 2
    return middle > box.x + 1 && middle < box.x + box.w - 1 && Math.min(y, y2) < box.y + box.h - 3 && Math.max(y, y2) > box.y + box.h + 0.5
  })?.id
}
const VESSELS: ReadonlySet<Ware> = new Set(['flask', 'distilling-flask', 'conical-flask', 'beaker', 'test-tube', 'bottle', 'cylinder', 'trough'])

const TOOL = /烧瓶|锥形瓶|烧杯|试管|量筒|冷凝管|温度计|酒精灯|滴定管|漏斗|集气瓶|洗气瓶|广口瓶|水槽|盐桥|\b(?:flask|beaker|test.?tube|condenser|thermometer|burette|funnel|salt.?bridge)\b/i
/** 有现成的仪器却拿圆圈和线去凑：说清是哪一样。 */
export const namesWare = (label: string | undefined, parts: readonly ScenePart[]): boolean => label !== undefined && TOOL.test(label) && !parts.some(({ is }) => is === 'ware') && parts.filter(({ is }) => is === 'line' || is === 'shape').length >= 4
const RIDE = /骑手|骑车|自行车|单车|汽车|轿车|\b(?:bike|bicycle|cyclist|rider|car)\b/i
export const fakedWare = ({ id, is, text = '', thick }: ScenePart): boolean => {
  const names = (words: RegExp): boolean => words.test(text) || words.test(id.replace(/[_-]/g, ' '))
  return ((is === 'shape' || (is === 'line' && thick === true)) && (names(TOOL) || names(RIDE))) || (is === 'thing' && names(RIDE))
}
