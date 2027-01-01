/**
 * 把接线表整理成课本上的样子：几条线碰头的节点排在上面一排，地线在最下面，
 * 支路一条条竖着挂；两个节点之间的横着接；只有一条回路的画成方框。
 * 这里只管谁挨着谁，画在 circuit-ladder.tsx。整理不出来（线非交叉不可）就给 undefined。
 */
import { supply } from '../../../model/lecture/chalk/circuit-net.js'
import type { Edge, Net } from '../../../model/lecture/chalk/circuit-net.js'

/** 顺着走的一个元件。`flip`：走进去的那一头是它的 b。 */
export interface Hop { readonly p: Edge; readonly flip: boolean }
/** 中间没有岔路的一串。`mids`：两个元件之间的节点。 */
export interface Chain { readonly from: string; readonly to: string; readonly hops: readonly Hop[]; readonly mids: readonly string[] }
export interface Link { readonly i: number; readonly j: number; readonly level: number; readonly chain: Chain }
export interface Ladder {
  readonly tops: readonly string[]
  /** 每个节点底下挂着的，从节点走到地。 */
  readonly drops: readonly (readonly Chain[])[]
  readonly links: readonly Link[]
}

export const back = ({ from, to, hops, mids }: Chain): Chain => ({ from: to, to: from, hops: [...hops].reverse().map(({ p, flip }) => ({ p, flip: !flip })), mids: [...mids].reverse() })
export const fed = ({ hops }: Chain): boolean => hops.some(({ p }) => supply(p) || p.kind === 'current')

function chainsOf({ nodes, edges, ground }: Net): Chain[] | undefined {
  const at = new Map(nodes.map((node) => [node, edges.filter(({ a, b }) => a === node || b === node)]))
  if (edges.some(({ kind }) => kind === 'opamp') || [...at.values()].some(({ length }) => length < 2)) return undefined
  const main = (node: string): boolean => node === ground || at.get(node)!.length > 2
  const used = new Set<Edge>()
  const out: Chain[] = []
  for (const from of nodes.filter(main)) {
    for (const first of at.get(from)!) {
      if (used.has(first)) continue
      const hops: Hop[] = []
      const mids: string[] = []
      let [here, p] = [from, first]
      for (;;) {
        used.add(p)
        hops.push({ p, flip: p.a !== here })
        here = p.a === here ? p.b : p.a
        if (main(here)) break
        mids.push(here)
        p = at.get(here)!.find((other) => !used.has(other))!
      }
      out.push({ from, to: here, hops, mids })
    }
  }
  return used.size === edges.length ? out : undefined
}

const orders = (names: readonly string[]): string[][] => (names.length < 2 ? [[...names]] : names.flatMap((name, i) => orders(names.filter((_, k) => k !== i)).map((rest) => [name, ...rest])))

/** 挨着的第一条走直线，其余的一层层架在上面。架着的互相穿插就画不清楚了。 */
function linked(chains: readonly Chain[], tops: readonly string[]): Link[] | undefined {
  const spans = chains.map((chain) => {
    const [a, b] = [tops.indexOf(chain.from), tops.indexOf(chain.to)]
    return a < b ? { i: a, j: b, chain } : { i: b, j: a, chain: back(chain) }
  }).sort((a, b) => a.j - a.i - (b.j - b.i))
  const out: Link[] = []
  for (const { i, j, chain } of spans) {
    const under = out.filter((other) => other.i < j && i < other.j)
    const level = j - i === 1 && under.length === 0 ? 0 : Math.max(0, ...under.map(({ level: had }) => had)) + 1
    if (level > 0 && out.some((other) => other.level > 0 && ((other.i < i && i < other.j && other.j < j) || (i < other.i && other.i < j && j < other.j)))) return undefined
    out.push({ i, j, level, chain })
  }
  return out
}

/** 只有一条回路：从地走一圈回到地。电源在左边。 */
export function loopOf(net: Net): Chain | undefined {
  const chains = chainsOf(net)
  const only = chains?.length === 1 ? chains[0]! : undefined
  if (!only || only.hops.length < 2) return undefined
  const starts = (chain: Chain): boolean => fed({ ...chain, hops: chain.hops.slice(0, 1) })
  return starts(only) || !starts(back(only)) ? only : back(only)
}

export function ladderOf(net: Net): Ladder | undefined {
  const chains = chainsOf(net)
  if (!chains || chains.some(({ from, to }) => from === to)) return undefined
  const { ground } = net
  const names = net.nodes.filter((node) => node !== ground && chains.some(({ from, to }) => from === node || to === node))
  if (names.length === 0 || names.length > 5) return undefined
  const hangs = chains.filter(({ from, to }) => from === ground || to === ground).map((chain) => (chain.to === ground ? chain : back(chain)))
  const across = chains.filter(({ from, to }) => from !== ground && to !== ground)
  let best: { cost: number; ladder: Ladder } | undefined
  for (const tops of orders(names)) {
    const links = linked(across, tops)
    if (!links) continue
    const source = tops.findIndex((top) => hangs.some((chain) => chain.from === top && fed(chain)))
    const cost = links.reduce((sum, { level, i, j }) => sum + level * 10 + (j - i - 1) * 4, 0) + Math.max(0, source)
    if (best && best.cost <= cost) continue
    const drops = tops.map((top, i) => {
      const own = hangs.filter(({ from }) => from === top)
      // 最右边的节点，电源靠外
      return i > 0 && i === tops.length - 1 ? [...own.filter((chain) => !fed(chain)), ...own.filter(fed)] : own
    })
    best = { cost, ladder: { tops, drops, links } }
  }
  return best?.ladder
}
