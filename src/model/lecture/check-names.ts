/**
 * 图和名字对账：线旁边写着 y = x³，画的就得是 x³；涂的那块写着面积是 5，按这条曲线积出来也得是 5。
 *
 * 只比写成式子、写成一个数的。名字是「需求线」这种话，或者写的是反过来的式子（Q = 40 − 2P），都不管。
 */
import { switched } from '../sums/calculus.js'
import { numberText } from '../sums/check.js'
import { readExpr } from '../sums/read.js'
import { compileExpr } from './expr.js'
import type { Fn } from './expr.js'
import { bareTex } from './ink.js'
import { stepActions, type Action, type Step } from './types.js'

type Plot = Extract<Action, { type: 'plot' }>
const fnOf = (text: string): Fn | undefined => { try { return compileExpr(text) } catch { return undefined } }
const short = (value: number): string => numberText(Number(value.toPrecision(4)))

/** 名字里写的那条式子，写全了、只含 x 才拿来比。 */
function promised(label: string): Fn | undefined {
  const [, body] = /^\s*(?:y|[a-zA-Z]\s*\(\s*x\s*\))\s*=\s*([^=≈<>≤≥，,；;：:（）]+?)\s*$/.exec(label.replace(/\$/g, '').replace(/\\left|\\right/g, '')) ?? []
  const expr = body === undefined ? undefined : readExpr(body, true)
  return expr && [...expr.letters].every((letter) => letter === 'x') ? (x) => expr.at(new Map([['x', x]])) : undefined
}
function wrongName(label: string | undefined, fn: string, { xMin, xMax }: Plot): string | undefined {
  const said = label === undefined ? undefined : promised(label)
  const drawn = fnOf(fn)
  if (!said || !drawn) return undefined
  const at = [0.13, 0.31, 0.52, 0.74, 0.91].map((part) => xMin + part * (xMax - xMin))
    .map((x) => ({ x, a: said(x), b: drawn(x) })).filter(({ a, b }) => Number.isFinite(a) && Number.isFinite(b))
  const span = Math.max(...at.map(({ b }) => Math.abs(b)), 1e-9)
  const off = at.find(({ a, b }) => Math.abs(a - b) > 0.02 * span)
  return off && `the label says ${JSON.stringify(label)} but fn is ${JSON.stringify(fn)}: at x = ${short(off.x)} the label gives ${short(off.a)}, the curve is at ${short(off.b)}. Make them the same`
}

/** 涂色旁边写的那个数。读不出唯一一个数的，不比。 */
function claimed(label: string): number | undefined {
  const plain = label.replace(/\$/g, '')
  const [, tail] = /(?:=|≈|\\approx)\s*([^=≈]+)$/.exec(plain) ?? []
  const numbers = plain.match(/[-−]?\d+(?:\.\d+)?/g) ?? []
  const text = tail ?? (/面积|\barea\b/i.test(plain) && numbers.length === 1 ? numbers[0] : undefined)
  const expr = text === undefined ? undefined : readExpr(text.replace(/(?:\\text|\\mathrm)\s*\{[^{}]*\}/g, '').replace(/[\s\u4e00-\u9fff]+$/, ''), true)
  return expr && expr.letters.size === 0 ? expr.at(new Map()) : undefined
}
function wrongArea(action: Extract<Action, { type: 'area' }>, plot: Plot): string | undefined {
  const said = action.label === undefined ? undefined : claimed(action.label)
  const top = fnOf(plot.fn)
  const under = action.under === undefined ? () => 0 : fnOf(action.under)
  if (said === undefined || !Number.isFinite(said) || !top || !under) return undefined
  const many = 600
  const step = (action.to - action.from) / many
  let net = 0
  let whole = 0
  for (let i = 0; i <= many; i += 1) {
    const x = action.from + i * step
    const gap = (top(x) - under(x)) * (i === 0 || i === many ? 1 : i % 2 === 1 ? 4 : 2) * step / 3
    net += gap
    whole += Math.abs(gap)
  }
  if (!Number.isFinite(net) || !Number.isFinite(whole)) return undefined
  // 正负抵消着算、都当正的算，两种说法都有人用
  const right = [net, whole].some((real) => {
    const [a, b] = [Math.abs(said), Math.abs(real)]
    return Math.abs(a - b) <= Math.max(0.02, 0.04 * Math.max(a, b)) || switched(said, real)
  })
  return right ? undefined : `the label says ${JSON.stringify(bareTex(action.label!))} but the shaded part from ${action.from} to ${action.to} works out to ${short(net)}. Correct the number, or the ends`
}

export function wrongNames(before: readonly Action[], steps: readonly Step[]): { step: number; message: string }[] {
  const plots = new Map<string, Plot>()
  const several = new Set<string>()
  const issues: { step: number; message: string }[] = []
  const take = (action: Action, step: number): void => {
    if (action.type === 'plot') plots.set(action.id, action)
    if (action.type === 'curve') several.add(action.target)
    if (step === 0) return
    const plot = action.type === 'plot' ? action : action.type === 'curve' || action.type === 'area' ? plots.get(action.target) : undefined
    if (!plot) return
    const problem = action.type === 'plot' || action.type === 'curve' ? wrongName(action.label, action.fn, plot)
      // 图上不止一条线的，涂的不一定是第一条下面
      : action.type === 'area' && (!several.has(action.target) || action.under !== undefined) ? wrongArea(action, plot) : undefined
    if (problem !== undefined) issues.push({ step, message: problem })
  }
  for (const action of before) take(action, 0)
  steps.forEach((step, i) => stepActions(step).forEach((action) => take(action, i + 1)))
  return issues
}
