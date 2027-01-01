import type { NodeBox } from './layout.js'
import type { DiagramAction } from './types.js'

/** 一分为二的树：导师按格子写位置，左边那枝常常落在父节点正下方，看不出是左是右。有这样的分叉，就把每个分叉的父节点挪到两枝中间。 */
export function forked(action: DiagramAction, nodes: readonly NodeBox[]): readonly NodeBox[] {
  const at = new Map(action.nodes.map((node) => [node.id, node]))
  const under = new Map<string, string[]>()
  const owned = new Set<string>()
  for (const { from, to } of action.edges) {
    const [up, down] = [at.get(from), at.get(to)]
    if (!up || !down || down.row <= up.row || owned.has(to)) return nodes
    owned.add(to)
    under.set(from, [...(under.get(from) ?? []), to])
  }
  const forks = [...under].filter(([, below]) => below.length === 2)
  if ([...under.values()].some((below) => below.length > 2) || !forks.some(([id, below]) => below.some((one) => at.get(one)!.col === at.get(id)!.col))) return nodes
  const mid = new Map(nodes.map((box) => [box.id, box.x + box.w / 2]))
  // 从最下面一层往上挪，上面的跟着下面的新位置走
  for (const [id, below] of forks.sort(([a], [b]) => at.get(b)!.row - at.get(a)!.row)) mid.set(id, (mid.get(below[0]!)! + mid.get(below[1]!)!) / 2)
  const moved = nodes.map((box) => ({ ...box, x: mid.get(box.id)! - box.w / 2 }))
  const tight = moved.some((one, i) => moved.some((two, j) => j > i && at.get(one.id)!.row === at.get(two.id)!.row && Math.abs(mid.get(one.id)! - mid.get(two.id)!) < (one.w + two.w) / 2 + 12))
  return tight ? nodes : moved
}
