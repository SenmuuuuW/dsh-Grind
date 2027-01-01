/** One series loop. A classroom time is in seconds, while chalk.at is a
 * percentage of the drawing's span. Never round a requested instant to a frame. */
import { solve } from './circuit-solve.js'
import type { Charge, Result } from './circuit-solve.js'
import type { Edge } from './circuit-net.js'
import type { Chalk, Revise } from './types.js'

export interface RC {
  readonly r: Edge
  readonly c: Edge
  readonly clock: Charge
  readonly source: Edge | undefined
  readonly v0: number
}
export const sameRC = (a: number, b: number) => Math.abs(a-b) <= 1e-10 * Math.max(Math.abs(a), Math.abs(b))

/** Check connectivity as well as values. Walk from R.b towards C to recover
 * the sign of the drop, also for a reversed part or a discharging capacitor. */
export function seriesRC(s: Result): RC | undefined {
  const { cap, edges, nodes } = s.net
  const { rc } = s
  if (!cap || !rc || edges.some(p => !['source','wire','ammeter','resistor','capacitor','switch'].includes(p.kind) ||
    p.kind === 'switch' && !p.closed)) return
  const rs = edges.filter(p => p.kind === 'resistor')
  const sources = edges.filter(p => p.kind === 'source')
  const r = rs[0]
  if (!r || rs.length !== 1 || sources.length > 1 || !sameRC(r.value, rc.resistance)) return
  if (nodes.some(n => edges.filter(p => p.a === n || p.b === n).length !== 2)) return
  const seen = new Set([r])
  let node = r.b
  let sign = 0
  while (seen.size < edges.length) {
    const next = edges.find(p => !seen.has(p) && (p.a === node || p.b === node))
    if (!next) return
    const forward = next.a === node
    if (next === cap) sign = forward ? 1 : -1
    seen.add(next)
    node = forward ? next.b : next.a
  }
  if (node !== r.a || !sign) return
  return { r, c: cap, source: sources[0], clock: rc, v0: sign * (rc.final - rc.initial) }
}

// Avoid subtracting nearly equal voltages when the transient has nearly died out.
export const resistorAt = (loop: RC, seconds: number): number => loop.v0 * Math.exp(-seconds / loop.clock.tau)

/** Keep the original span where an integer frame exists. Otherwise the caller
 * can explicitly request a shorter / longer window ending exactly at t. */
export function locateRC(scene: Chalk, loop: RC, time: number, focus: string): Revise | undefined {
  if (!(time >= 0) || !Number.isFinite(time)) return
  const at = Math.round(time / loop.clock.span * 100)
  const step: Revise = { type: 'revise', target: scene.id, focus: [focus] }
  if (at <= 100 && sameRC(loop.clock.span * (at / 100), time)) return { ...step, at }
  if (time > 1e12 || typeof scene.parts.find(p => p.id === loop.c.id)?.time === 'string') return
  return { ...step, set: [{ id: loop.c.id, time }], at: 100 }
}

export function loopOf(scene: Chalk): RC | undefined {
  if (scene.domain !== 'circuit' || !scene.parts.some(p => p.kind === 'capacitor')) return
  try { return seriesRC(solve(scene)) } catch { return }
}
