/** 课本上的电路图：节点在上、地线在下、支路竖着挂。谁挨着谁在 ladder.ts 里排好。 */
import type { ReactNode } from 'react'

import { nominal } from '../../../model/lecture/chalk/circuit-net.js'
import type { Edge } from '../../../model/lecture/chalk/circuit-net.js'
import { Component, Ground, Joint, Label, Paper, ink } from './circuit-parts.js'
import type { DiagramProps } from './circuit-parts.js'
import { spanOf } from './circuit-series.js'
import { ladderOf, loopOf } from './ladder.js'
import type { Chain } from './ladder.js'

/** 竖着的一个元件占多高、横着的一层占多高。 */
const [TALL, LAYER] = [82, 80]
const WIDEST = 575

const besides = (p: Edge, zh: boolean): number => 24 + Math.max(spanOf(p.id), spanOf(nominal(p, zh))) + 8
const long = (p: Edge, zh: boolean): number => Math.max(92, spanOf(nominal(p, zh)) + 30, spanOf(p.id) + 34)
const lengthOf = ({ hops }: Chain, zh: boolean): number => hops.reduce((sum, { p }) => sum + long(p, zh), 0)

export function ladder(d: DiagramProps): ReactNode {
  const { s, zh } = d
  const { ground } = s.net
  const wires: ReactNode[] = []
  const parts: ReactNode[] = []
  const marks: ReactNode[] = []
  const wire = (path: string): void => { wires.push(<path key={wires.length} d={path} />) }
  const joint = (x: number, y: number, name?: string): void => { marks.push(<Joint key={marks.length} x={x} y={y} name={name} above />) }

  /** 横着的一串，两头的导线一起画。 */
  const across = (chain: Chain, x: number, w: number, y: number): void => {
    const total = lengthOf(chain, zh)
    let start = x
    for (const [i, { p, flip }] of chain.hops.entries()) {
      const own = long(p, zh) * w / total
      const middle = start + own / 2
      wire(`M${start} ${y}H${middle - 20}M${middle + 20} ${y}H${start + own}`)
      parts.push(<Component key={p.id} d={d} p={p} x={middle} y={y} flip={flip} />)
      if (i) joint(start, y, chain.mids[i - 1])
      start += own
    }
  }
  /** 竖着的一串，从上往下。中间节点的名字写在左边。 */
  const down = (chain: Chain, x: number, top: number, bottom: number): void => {
    const own = (bottom - top) / chain.hops.length
    for (const [i, { p, flip }] of chain.hops.entries()) {
      const middle = top + own * (i + 0.5)
      wire(`M${x} ${top + own * i}V${middle - 20}M${x} ${middle + 20}V${top + own * (i + 1)}`)
      parts.push(<Component key={p.id} d={d} p={p} x={x} y={middle} vertical flip={flip} />)
      if (i) {
        const y = top + own * i
        joint(x, y)
        marks.push(<Label key={`n${marks.length}`} x={x - 9} y={y} text={chain.mids[i - 1]!} align="end" size={13} bold mask />)
      }
    }
  }
  const earth = (x: number, y: number): ReactNode => <><Ground x={x} y={y} />{ground !== '0' && <Label x={x + 14} y={y + 10} text={ground} align="start" size={13} bold />}</>

  const loop = loopOf(s.net)
  if (loop) {
    const [first, ...rest] = loop.hops
    const last = rest.pop()!
    const middle: Chain = { from: loop.mids[0]!, to: loop.mids.at(-1)!, hops: rest, mids: loop.mids.slice(1, -1) }
    const w = Math.max(210, besides(first!.p, zh) + 40, lengthOf(middle, zh) + 16)
    const [x, y, bottom] = [30, 40, 40 + TALL + 54]
    const width = x + w + besides(last.p, zh)
    if (width > WIDEST) return undefined
    const centre = (y + bottom) / 2
    wire(`M${x} ${bottom}V${centre + 20}M${x} ${centre - 20}V${y}M${x + w} ${y}V${centre - 20}M${x + w} ${centre + 20}V${bottom}H${x}`)
    // 左边是从下往上走的
    parts.push(<Component key={first!.p.id} d={d} p={first!.p} x={x} y={centre} vertical flip={!first!.flip} />, <Component key={last.p.id} d={d} p={last.p} x={x + w} y={centre} vertical flip={last.flip} />)
    if (rest.length > 0) across(middle, x, w, y)
    else wire(`M${x} ${y}H${x + w}`)
    joint(x, y, rest.length > 0 ? loop.mids[0] : undefined)
    joint(rest.length > 0 ? x + w : x + w / 2, y, loop.mids.at(-1))
    return <Paper width={width} height={bottom + 26} title={zh ? '一条回路' : 'One loop'}>{wires}{earth(x + w / 2, bottom)}{marks}{parts}</Paper>
  }

  const plan = ladderOf(s.net)
  if (!plan) return undefined
  const { tops, drops, links } = plan
  const layers = Math.max(0, ...links.map(({ level }) => level))
  const y = 48 + layers * LAYER
  const bottom = y + Math.max(1, ...drops.flat().map(({ hops }) => hops.length)) * TALL + 8
  const named = (chain: Chain): number => Math.max(26, ...chain.mids.map((mid) => spanOf(mid) + 16))
  // 每条支路的横坐标。节点之间要留够横着那一串的地方
  const xs: number[][] = []
  let end = 0
  for (const [i, own] of drops.entries()) {
    const room = i === 0 ? 0 : Math.max(...links.filter((link) => link.i === i - 1 && link.j === i).map(({ chain }) => lengthOf(chain, zh) + 12), 60)
    const from = xs.at(-1)?.at(-1) ?? 0
    const at: number[] = []
    if (own.length === 0) { at.push(i === 0 ? 20 : Math.max(end + 14, from + room)); end = at[0]! }
    for (const chain of own) {
      const left = named(chain)
      const x = at.length > 0 ? Math.max(end + left, at.at(-1)! + 84) : i === 0 ? left + 4 : Math.max(end + left, from + room)
      at.push(x)
      end = x + Math.max(...chain.hops.map(({ p }) => besides(p, zh)))
    }
    xs.push(at)
  }
  // 架在上面、跨过别的节点的，自己也得放得下
  if (links.some(({ i, j, chain }) => xs[j]![0]! - xs[i]!.at(-1)! < lengthOf(chain, zh) * 0.9)) return undefined
  const width = end + 6
  if (width > WIDEST) return undefined
  const feet = drops.flatMap((own, i) => (own.length > 0 ? xs[i]! : []))
  if (feet.length === 0) return undefined

  for (const { i, j, level, chain } of links) {
    const [a, b] = [xs[i]!.at(-1)!, xs[j]![0]!]
    const row = y - level * LAYER
    if (level) wire(`M${a} ${y}V${row}M${b} ${y}V${row}`)
    across(chain, a, b - a, row)
  }
  for (const [i, own] of drops.entries()) {
    const at = xs[i]!
    const [l, r] = [at[0]!, at.at(-1)!]
    if (r > l) wire(`M${l} ${y}H${r}`)
    own.forEach((chain, k) => down(chain, at[k]!, y, bottom))
    const [left, right] = [links.filter((link) => link.j === i), links.filter((link) => link.i === i)]
    for (const [k, x] of at.entries()) {
      const meets = (own.length > 0 ? 1 : 0) + (k > 0 ? 1 : 0) + (k < at.length - 1 ? 1 : 0) + (k === 0 ? left.length : 0) + (k === at.length - 1 ? right.length : 0)
      if (meets > 2) joint(x, y)
    }
    // 上面架着线的，名字让到边上
    const risen = [...left, ...right].some(({ level }) => level > 0)
    const volts = d.hidden ? '' : `${Number(s.potential.get(tops[i]!)!.toPrecision(5))} V`
    const x = risen ? (left.length > 0 ? r + 7 : l - 7) : (l + r) / 2
    const align = risen ? (left.length > 0 ? 'start' : 'end') : 'middle'
    marks.push(<g key={`t${i}`}><Label x={x} y={y - 15} text={tops[i]!} align={align} size={13.5} bold mask />{volts && !risen && <Label x={x} y={y - 33} text={volts} color={ink} size={13.5} bold />}</g>)
  }
  wire(`M${Math.min(...feet)} ${bottom}H${Math.max(...feet)}`)
  feet.slice(1, -1).forEach((x) => joint(x, bottom))
  const foot = feet.length > 2 ? feet[Math.floor(feet.length / 2)]! : (feet[0]! + feet.at(-1)!) / 2
  return <Paper width={width} height={bottom + 26} title={zh ? '节点在上，地线在下，支路竖着接' : 'Nodes on top, ground below, one branch per column'}>{wires}{earth(foot, bottom)}{marks}{parts}</Paper>
}
