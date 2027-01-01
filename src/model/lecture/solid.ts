/**
 * 立体图形：长方体、棱柱、棱锥。正面照原样，往后的棱朝右上方斜过去、画短一半，和课本上的画法一样。
 * 看不见的棱画虚线，哪几条看不见是算出来的。顶点默认都标字母：底面从 A 起转一圈，上面那一圈是 A₁ B₁ C₁，棱锥的尖是 P。
 *
 * 导师只写一样东西，这里把它拆成顶点和棱。拆出来的各有编号（`cube-A1`、`cube-AB`），后面能单独点亮、连线。
 */
import type { ScenePart, Vec } from './scene.js'
import { openedWare } from './ware.js'

export const SOLIDS = ['cuboid', 'prism', 'pyramid'] as const
export type Solid = (typeof SOLIDS)[number]
export const SOLID_R = 24
type Body = Pick<ScenePart, 'solid' | 'sides' | 'size' | 'names'>
type Point = readonly [number, number, number]

/** 往后一格，在纸上往右、往上各走多少。课本常画 45 度，那样正方体的体对角线 AC₁ 正好压在 D 和 B₁ 上，所以放平一点。 */
const BACK = { x: 0.44, y: 0.26 } as const
/** 底面第一个角摆在哪个方向，画出来没有哪两条棱叠在一起。 */
const FIRST: Readonly<Record<number, number>> = { 3: 155, 5: 200, 6: 200 }

const baseOf = ({ solid, sides }: Body): number => (solid === 'cuboid' ? 4 : sides ?? (solid === 'pyramid' ? 4 : 3))
export const cornerCount = (body: Body): number => (body.solid === 'pyramid' ? baseOf(body) + 1 : baseOf(body) * 2)
/** 每个顶点叫什么。题里另有叫法就用题里的，先底面，再上面。 */
export function cornerNames(body: Body): readonly string[] {
  const base = Array.from('ABCDEF').slice(0, baseOf(body))
  return body.names ?? [...base, ...(body.solid === 'pyramid' ? ['P'] : base.map((one) => `${one}1`))]
}
const LOW = '₀₁₂₃₄₅₆₇₈₉'
const written = (name: string): string => name.replace(/\d/g, (one) => LOW[Number(one)]!)
const plain = (name: string): string => name.replace(/[₀-₉]/g, (one) => String(LOW.indexOf(one))).replace(/[^A-Za-z0-9]/g, 'p')

function pointsOf(body: Body): Point[] {
  const n = baseOf(body)
  const [w = 1, d = 1, h = 1] = body.size ?? []
  const ring = n === 4 ? [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]] as const
    : Array.from({ length: n }, (_, i) => { const way = ((FIRST[n]! + (360 / n) * i) * Math.PI) / 180; return [Math.cos(way) * 0.58, Math.sin(way) * 0.58] as const })
  const floor = ring.map(([x, z]): Point => [x * w, 0, z * d])
  return [...floor, ...(body.solid === 'pyramid' ? [[0, h, 0] as Point] : floor.map(([x, , z]): Point => [x, h, z]))]
}
function facesOf(body: Body): number[][] {
  const n = baseOf(body)
  const ring = Array.from({ length: n }, (_, i) => i)
  return body.solid === 'pyramid' ? [ring, ...ring.map((i) => [i, (i + 1) % n, n])] : [ring, ring.map((i) => i + n), ...ring.map((i) => [i, (i + 1) % n, ((i + 1) % n) + n, i + n])]
}
const less = (a: Point, b: Point): Point => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a: Point, b: Point): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** 从右上前方看过去，这一面朝不朝着我们。 */
function facing(face: readonly number[], points: readonly Point[]): boolean {
  const [a, b, c] = face.slice(0, 3).map((i) => points[i]!) as [Point, Point, Point]
  const [u, v] = [less(b, a), less(c, a)]
  const out: Point = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const middle = [0, 1, 2].map((k) => points.reduce((sum, one) => sum + one[k]!, 0) / points.length) as unknown as Point
  return Math.sign(dot(out, less(a, middle))) * dot(out, [BACK.x, BACK.y, -1]) > 1e-9
}

/** 字母写在顶点的哪一边：离这个角上的几条棱都远，差不多远就往外。 */
function clearWay(at: Vec, ends: readonly Vec[], middle: Vec): number {
  const way = (to: Vec): number => (Math.atan2(to.y - at.y, to.x - at.x) * 180) / Math.PI
  const apart = (a: number, b: number): number => { const gap = Math.abs(a - b) % 360; return gap > 180 ? 360 - gap : gap }
  const taken = ends.map(way)
  const outward = way(middle) + 180
  const cost = (one: number): number => apart(one, outward) * 0.3 - Math.min(80, ...taken.map((edge) => apart(one, edge)))
  return Array.from({ length: 24 }, (_, i) => i * 15).reduce((a, b) => (cost(b) < cost(a) - 1e-9 ? b : a))
}

/** 拆成一条条棱和一个个顶点。那一样东西自己还留着，挪它、点亮它、拿掉它，就是对整个立体做。 */
export function opened(part: ScenePart): ScenePart[] {
  if (part.is === 'ware') return openedWare(part)
  if (part.is !== 'solid') return [part]
  const { id, x = 50, y = 35, r = SOLID_R, look, tone, text, letters = true } = part
  const [points, names, faces] = [pointsOf(part), cornerNames(part), facesOf(part)]
  const flat = points.map(([px, py, pz]): Vec => ({ x: px + pz * BACK.x, y: -(py + pz * BACK.y) }))
  const [xs, ys] = [flat.map((one) => one.x), flat.map((one) => one.y)]
  const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)]
  const scale = (r * 2) / Math.max(right - left, bottom - top)
  const spots = flat.map((one): Vec => ({ x: x + (one.x - (left + right) / 2) * scale, y: y + (one.y - (top + bottom) / 2) * scale }))
  const edges = new Map<string, { readonly ends: readonly [number, number]; seen: boolean }>()
  for (const face of faces) {
    const seen = facing(face, points)
    face.forEach((a, i) => {
      const b = face[(i + 1) % face.length]!
      const ends = [Math.min(a, b), Math.max(a, b)] as const
      const known = edges.get(ends.join())
      edges.set(ends.join(), { ends, seen: seen || known?.seen === true })
    })
  }
  const vertex = (i: number): string => `${id}-${plain(names[i]!)}`
  return [
    { ...part, x, y, r, text: undefined },
    ...[...edges.values()].map(({ ends: [a, b], seen }): ScenePart => ({ id: `${vertex(a)}${plain(names[b]!)}`, is: 'line', of: id, from: vertex(a), to: vertex(b), look: seen ? look : 'ghost', tone })),
    ...spots.map((at, i): ScenePart => ({
      id: vertex(i), is: 'dot', of: id, ...at, look, tone, ...(letters ? { text: written(names[i]!) } : {}),
      turn: clearWay(at, [...edges.values()].flatMap(({ ends }) => (ends[0] === i ? [spots[ends[1]]!] : ends[1] === i ? [spots[ends[0]]!] : [])), { x, y }),
    })),
    ...(text ? [{ id: `${id}-name`, is: 'text' as const, of: id, by: id, side: 'below' as const, text }] : []),
  ]
}

/** 导师写全了没有。没问题就是空的。 */
export function solidNeeds(part: ScenePart): string | null {
  if (part.solid === undefined) return `a solid needs "solid", one of: ${SOLIDS.join(', ')}`
  if (part.sides !== undefined && (part.sides < 3 || part.sides > 6)) return 'the base of a solid has 3 to 6 sides'
  if (!part.names) return null
  const count = cornerCount(part)
  if (part.names.length !== count) return `this ${part.solid} has ${count} vertices but "names" gives ${part.names.length}; name the base in order round it, then ${part.solid === 'pyramid' ? 'the apex' : 'the top in the same order'}`
  return new Set(part.names.map(plain)).size === count ? null : 'every vertex needs a name of its own'
}
