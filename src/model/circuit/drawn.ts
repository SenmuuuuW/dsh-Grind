/** 只画接线、不算读数的电路：三极管、场效应管、运放、电容、二极管、交流源、地和电源端。
 * 放大电路、直流通路、交流通路都靠它当场搭出来。读数由导师讲，图上一个数也不替他算。
 */
import type { Circuit, Part } from './plan.js'

/** 三只脚的。 */
export const TRIPODS = ['npn', 'pnp', 'nmos', 'pmos', 'opamp'] as const
export const DRAWN_KINDS = ['capacitor', 'inductor', 'diode', 'zener', 'led', 'ac', 'current', 'controlled', ...TRIPODS] as const
export type DrawnKind = (typeof DRAWN_KINDS)[number]
/** 接到哪儿就停在哪儿的一头：地、电源端、信号从这儿进、从这儿出。 */
export const ENDS = ['ground', 'supply', 'in', 'out'] as const
export interface End { at: string; is: (typeof ENDS)[number]; name?: string | undefined }

export const wideRE = /^[A-H][1-6]$/
export const wideWireRE = /^[A-H][1-6]-[A-H][1-6]$/
export const wideIdRE = /^[A-Za-zπβ]{1,5}[0-9]{0,2}$/

const DRAWN: ReadonlySet<string> = new Set(DRAWN_KINDS)
const TRI: ReadonlySet<string> = new Set(TRIPODS)
export const isTripod = (p: Part): boolean => TRI.has(p.kind)
export const drawnOnly = (d: Circuit): boolean => !!d.ends?.length || d.parts.some((p) => DRAWN.has(p.kind) || p.note !== undefined)

/** 一样元件占着哪一段格子（`pair`），和单独伸出去的那只脚（`lone`）。 */
export function legs(p: Part): { readonly pair: readonly [string, string]; readonly lone?: string } {
  if (!isTripod(p)) return { pair: [p.a, p.b] }
  return p.kind === 'opamp' ? { pair: [p.a, p.b], lone: p.c ?? '' } : { pair: [p.b, p.c ?? ''], lone: p.a }
}
export const pinsOf = (p: Part): string[] => { const { pair, lone } = legs(p); return lone === undefined ? [...pair] : [...pair, lone] }

const col = (at: string): number => at.charCodeAt(0)
const row = (at: string): number => Number(at[1])
/** 三只脚摆得对不对：两只脚在同一列、中间正好隔一格，另一只在隔壁那列、正对着空出来的一格。 */
export function tripodProblem(p: Part): string | null {
  if (!isTripod(p)) return p.c === undefined ? null : `${p.id}: only a transistor or an op amp has a pin c`
  const { pair: [u, v], lone = '' } = legs(p)
  if (![u, v, lone].every((at) => wideRE.test(at))) return `${p.id}: a ${p.kind} needs a, b and c, each a point such as B3`
  if (col(u) === col(v) && Math.abs(row(u) - row(v)) === 2 && Math.abs(col(lone) - col(u)) === 1 && row(lone) === (row(u) + row(v)) / 2) return null
  return p.kind === 'opamp'
    ? `${p.id}: put a (+) and b (−) in one column with one empty row between them, and the output c in the next column on that row, e.g. a B4, b B2, c C3`
    : `${p.id}: put b (${/mos/.test(p.kind) ? 'drain' : 'collector'}) and c (${/mos/.test(p.kind) ? 'source' : 'emitter'}) in one column with one empty row between them, and a (${/mos/.test(p.kind) ? 'gate' : 'base'}) in the column beside it on that row, e.g. a B3, b C2, c C4`
}

/** 名字、端点和悬空的线头。摆放有没有重叠由 `layout` 管。 */
export function wiringProblems(d: Circuit): string[] {
  const issues: string[] = []
  const ids = new Set<string>()
  for (const p of d.parts) {
    if (!wideIdRE.test(p.id) || ids.has(p.id)) issues.push(`${p.id}: give every part its own short id, e.g. R1, RC, C1, Q1`)
    ids.add(p.id)
    const wrong = tripodProblem(p)
    if (wrong) issues.push(wrong)
  }
  if (d.find || d.hide) issues.push('This circuit is only drawn, nothing is computed from it. Leave out find and hide.')
  if (issues.length) return issues
  const wires = (d.wires ?? []).map((w) => [w.slice(0, 2), w.slice(3)])
  const touching = new Map<string, number>()
  const touch = (at: string): void => { touching.set(at, (touching.get(at) ?? 0) + 1) }
  for (const at of [...d.parts.flatMap(pinsOf), ...wires.flat()]) touch(at)
  // 线从端点中间穿过去的，也算接上
  const across = (at: string): boolean => wires.some(([a = '', b = '']) => at !== a && at !== b && ((col(a) === col(at) && col(b) === col(at) && (row(a) - row(at)) * (row(b) - row(at)) < 0) || (row(a) === row(at) && row(b) === row(at) && (col(a) - col(at)) * (col(b) - col(at)) < 0)))
  const ended = new Set<string>()
  for (const { at, is, name } of d.ends ?? []) {
    if (!touching.has(at)) issues.push(`ends: nothing is connected at ${at}`)
    if (ended.has(at)) issues.push(`ends: ${at} already has one`)
    if (is !== 'ground' && !name) issues.push(`ends: name the ${is} at ${at}, e.g. ${is === 'supply' ? 'VCC' : is === 'in' ? 'vi' : 'vo'}`)
    ended.add(at)
  }
  for (const { at, name } of d.nodes ?? []) if (!touching.has(at)) issues.push(`Node ${name} must sit on a terminal; nothing is connected at ${at}`)
  const loose = [...touching].filter(([at, n]) => n < 2 && !ended.has(at) && !across(at)).map(([at]) => at)
  if (loose.length) issues.push(`Loose ends at ${loose.join(', ')}. Join each to something, or finish it with ends: ground, supply, in or out.`)
  return issues
}

/** 导师回头看板上有什么。 */
/** 讲「电流从 VIN 经 D1、RL、D4 回来」时，中间那几段导线也要亮，不然路是断的。从电源出发的一圈收得拢。 */
export function litLeads(d: Circuit, leads: readonly { readonly a: string; readonly b: string }[], names: readonly string[]): ReadonlySet<number> {
  const lit = new Set<number>()
  const stops = names.map((name) => { const part = d.parts.find(({ id }) => id === name); return part ? pinsOf(part) : [...(d.ends ?? []), ...(d.nodes ?? [])].filter((one) => one.name === name).map(({ at }) => at) }).filter((pins) => pins.length > 0)
  const legsOf = stops.slice(1).map((to, i) => [stops[i]!, to] as const)
  if (stops.length > 2 && d.parts.some(({ id, kind }) => names.includes(id) && /^(?:source|ac|current)$/.test(kind))) legsOf.push([stops.at(-1)!, stops[0]!])
  for (const [from, to] of legsOf) {
    const came = new Map<string, readonly [string, number] | null>(from.map((at) => [at, null]))
    const queue = [...from]
    for (let at = queue.shift(); at !== undefined; at = queue.shift()) {
      if (to.includes(at)) { for (let step = came.get(at); step; step = came.get(step[0])) lit.add(step[1]); break }
      const here = at
      leads.forEach(({ a, b }, i) => { const next = a === here ? b : b === here ? a : undefined; if (next !== undefined && !came.has(next)) { came.set(next, [here, i]); queue.push(next) } })
    }
  }
  return lit
}

export const drawnFacts = (netlist: string): string => `${netlist}. Drawn only: no values are computed, so work out any number yourself.`
