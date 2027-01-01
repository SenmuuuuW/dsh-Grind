/**
 * 这一段里，学习者眼前有没有东西看。字、式子和名词卡不算，画的、摆的、比的、资料上剪下来的都算。
 *
 * 看得出「没有」，看不出「该不该有」，所以只问导师一句，不替它决定：它觉得一句话就明白，原样再送一次就行。
 */
import type { Element } from './check.js'
import { endpoints, wantsBfs, wantsDfs } from './chalk/graph-ask.js'
import { frameOf } from './chalk/graph-run.js'
import { materialOf } from './chalk/kit-shelf.js'
import { inspect, revise, type Snapshot } from './chalk/state.js'
import type { Chalk } from './chalk/types.js'
import { moments } from './physics/moments.js'
import { modelOf, settings, stopTime, tuned } from './physics/registry.js'
import { stepActions, stepKey } from './types.js'
import type { LessonCard, PhysicsAction, Segment, SegmentKind, Step } from './types.js'

export const SIGHTS: ReadonlySet<string> = new Set<Element['type']>(['diagram', 'plot', 'plane', 'table', 'bars', 'timeline', 'picture', 'molecule', 'circuit', 'schematic', 'ray', 'physics', 'chalk', 'scene', 'page', 'exam', 'clip', 'versus', 'brace'])
/** 只有锚定到原来那一步、并且确实补了图的答复才能消掉重画入口。旧课仍沿用旧的方式。 */
export function needsRedraw(parts:readonly Segment[],part:Segment,index:number):boolean {
  if (!part.lost?.includes(index))return false
  const at=stepKey(part.id,index)
  const required=part.redraw?.some(g=>g.index===index)
  return !parts.some(s=>s.kind==='answer' && s.anchor===at && !s.question && !s.circled && !s.correction && !s.dropped &&
    (!required || s.steps.some((step,i)=>!s.lost?.includes(i) && stepActions(step).some(a=>
      ['show','tune','revise'].includes(a.type) || SIGHTS.has(a.type) && !['table','versus','brace'].includes(a.type)))))
}
/** 两三句话的一小段，不用问。 */
const SHORT = 4
/** 学习者手上还有这么久的课没听，这时请导师重写一遍，他不会多等。 */
export const CALM_MS = 90_000

type Goal = NonNullable<LessonCard['see']>[number]
type Part = Pick<Segment, 'steps'> & Partial<Pick<Segment, 'dropped' | 'title' | 'kind'>>
interface Evidence { kind: string; id: string; content: string[]; model?: PhysicsAction; graph?: Snapshot }

const traversal = /^(visit|settle):([1-9]\d?)$/
export function walkGoal(goal: Pick<Goal, 'at' | 'with'>): goal is Pick<Goal, 'with'> & { at: string } {
  return typeof goal.at === 'string' && traversal.test(goal.at) &&
    /^(?:(?:chalk[ ./_-]+)?graph(?:[ ./_-]+walk)?|chalk|revise|walk)$/i.test(goal.with)
}

/** 动作与备课卡用同一条轨迹。回溯和检查已经访问过的边不计次，暂定距离也不算确定。 */
export function traversalFrame({g, trace}: ReturnType<typeof frameOf>, name: string, ordinal?: number) {
  if (g.algorithm === 'none') return
  const event = g.algorithm === 'dijkstra' ? 'settle' : 'visit'
  const match = traversal.exec(name)
  const n = match ? match[1] === event ? Number(match[2]) : undefined : event === 'visit' ? ordinal : undefined
  if (!n) return
  const at = trace.findIndex(f => f.order.length === n)
  if (at >= 0) return at
}

function walked(goal: Goal & {at:string}, drawings: Chalk[]): boolean {
  // walk 的编号只在图内唯一。两张图里都有同名 walk 时，必须给出父图的编号。
  const eligible = drawings.filter(d => d.parts.some(p => p.kind === 'walk' && (!goal.id || goal.id === d.id || goal.id === p.id)))
  if (new Set(eligible.map(d => d.id)).size !== 1) return false
  const bfs = wantsBfs.test(goal.what), dfs = wantsDfs.test(goal.what)
  return eligible.some(d => {
    if (d.guess || d.at === undefined) return false
    const run = frameOf(d, true), {g} = run
    const at = traversalFrame(run, goal.at)
    if (at === undefined) return false
    // A completed traversal still highlights the whole visit order, not
    // the exact state of the queue or the stack at discovery.
    if (d.at !== at && !(goal.at.startsWith('visit:') && run.now.event === 'done' &&
        run.now.order.length === run.trace[at]!.order.length &&
        /到不了|走不通|可达|够不着|没被碰到|走到.{0,12}(?:停|结束)|访问停在|reachable|cannot reach/i.test(goal.what) &&
        !/队列|出队|入队|入栈|出栈|刚访问|第一次|首次|依次|顺序|stack|queue|just visited|order/i.test(goal.what))) return false
    if (bfs !== dfs && g.algorithm !== (bfs ? 'bfs' : 'dfs')) return false
    const start = endpoints(goal.what.replace(/\$/g, ''), g.vertices.map(v => v.name)).start
    const first = g.vertices[g.start]
    return !start || first?.name === start || first?.id === start
  })
}

/** 同一张图可以来回演。每次 tune 都用那时的条件求时刻，不把后一组条件倒填回去。 */
function evidence(parts: readonly Part[], checkWalks: boolean): Evidence[] {
  const items: Evidence[] = []
  const live = new Map<string, Evidence>()
  for (const part of parts) {
    if (part.dropped) continue
    const current = part.kind === 'answer' ? new Map(live) : live
    for (const a of part.steps.flatMap(stepActions)) {
      if (!a) continue
      let item: Evidence | undefined
      if (a.type==='revise') {
        const old=current.get(a.target)
        if (old?.kind === 'chalk') {
          item = {...old,content:old.content.concat(a.focus??[],a.add?.flatMap(p=>[p.id,...typeof p.of==='string'?[p.of]:[]])??[])}
          if (old.graph?.ok) item.graph = revise(old.graph.scene, a)
        }
      } else if (a.type === 'cross' && !a.snippet && current.get(a.target)?.graph) {
        current.delete(a.target)
      } else if (a.type === 'tune') {
        const prior = current.get(a.target)?.model
        if (prior) item = { kind: 'physics', id: a.target, content: [], model: tuned(prior, a) }
      } else if (a.type === 'fill') {
        const old = current.get(a.target)
        if (old?.kind === 'table') item = { ...old, content: [...old.content, ...a.values] }
      } else if ('id' in a && SIGHTS.has(a.type)) {
        const content = 'label' in a && a.label ? [a.label] : []
        if (a.type==='chalk')content.push(a.domain,a.title??'',...a.parts.flatMap(p=>[p.id,p.kind,...typeof p.of==='string'?[p.of]:[]]))
        if (a.type === 'table') content.push(...a.rows.flat(), ...a.rows.map(row => row.join('')))
        if (part.title) content.push(part.title)
        item = { kind: a.type, id: a.id, content, ...(a.type === 'physics' ? { model: a } : {}) }
        if (checkWalks && a.type === 'chalk' && a.domain === 'graph') item.graph = inspect(a)
      }
      if (item) { items.push(item); current.set(item.id, item) }
    }
  }
  return items
}

/** 旧卡没有事件键。网络课中“发完”“到第一个比特”“到齐”对应三个不同的实验停点。 */
function stops(goal: Goal): (string | number)[] {
  if (goal.at !== undefined) return [goal.at]
  if (goal.with !== 'roundtrip') return []
  const what = goal.what
  const keys: string[] = []
  if (/发(?:送)?完|包尾离开|最后.{0,4}(?:比特|位).{0,4}发出|last bit sent|finish(?:es|ed)? sending/i.test(what)) keys.push('sent')
  if (/包头到|首(?:位|比特)|第\s*(?:一|1)\s*(?:位|比特)|first bit/i.test(what)) keys.push('bit')
  if (/整包|全部(?:抵达|到达)|(?:收|到)齐|请求.{0,3}(?:收完|收全)|开始回复|(?:whole|entire) (?:packet|request)|reply starts/i.test(what)) keys.push('reply')
  if (/回复.{0,3}(?:收完|到齐)|收完回复|reply complete/i.test(what)) keys.push('end')
  return keys
}

function reached(a: PhysicsAction, goal: number | string): boolean {
  const spec = modelOf(a.model)
  if (!spec) return a.at === goal
  const p = settings(spec, a)
  const time = stopTime(a, p, spec)
  const target = typeof goal === 'number' ? goal : moments(a.model, p, spec.duration(p)).find(m => m.key === goal)?.t
  return target !== undefined && Number.isFinite(time) && Math.abs(time - target) <= 8 * Number.EPSILON * Math.max(time, target)
}

const plain = (s: string): string => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
function related(item: Evidence, what: string): boolean {
  const key = plain(what)
  return item.content.some(s => {
    const word = plain(s)
    return !!key && (word.includes(key) || (word.length >= 3 && key.includes(word)))
  })
}

/** 有明确目标先按编号和时刻核验。只有同一种工具，不能证明两件不同的事都展示过。 */
export function unshown(card: LessonCard | undefined, parts: readonly Part[], isModel: (name: string) => boolean): Goal[] {
  const goals = card?.see ?? []
  if (!goals.length) return []
  const items = evidence(parts, goals.some(walkGoal))
  const drawings = items.flatMap(item => item.graph?.ok ? [item.graph.resolved] : [])
  return goals.filter(goal => {
    if (walkGoal(goal)) return !walked(goal, drawings)
    // 卡上写的是素材名：摆了这一样，或者用别的画法画了同一件事，都算
    if (goal.with === 'kit' || materialOf(goal.with)) return !items.some(item => item.kind === 'chalk' && item.content.includes(goal.with) || !['table', 'versus', 'brace'].includes(item.kind) && related(item, goal.what))
    if (!SIGHTS.has(goal.with) && !isModel(goal.with)) return false
    const same = items.filter(item => (item.kind === goal.with || item.model?.model === goal.with) && (!goal.id || goal.id === item.id))
    if (!same.length) return true
    const events = stops(goal)
    if (events.length) return !same.some(first => events.every(event => same.some(item => item.id === first.id && item.model && reached(item.model, event))))
    if (goal.id) return false
    if (goal.with === 'table' || goals.some(other => other !== goal && other.with === goal.with)) return !same.some(item => related(item, goal.what))
    return false
  })
}

export interface PartLook { readonly kind: SegmentKind; readonly steps: readonly Step[]; readonly last?: boolean | undefined; readonly onBoard: ReadonlyMap<string, Element> }

/** 有东西看就是 undefined；没有，就告诉导师板上现成的有哪几样。 */
export function unseen({ kind, steps, last = false, onBoard }: PartLook): string | undefined {
  if (kind !== 'lesson' || last || steps.length < SHORT) return undefined
  const sees = steps.flatMap(stepActions).some(action => SIGHTS.has('target' in action ? onBoard.get(action.target)?.type ?? '' : action.type))
  if (sees) return undefined
  const ready = [...onBoard.values()].filter(({ type }) => SIGHTS.has(type)).map(({ id, type }) => `${id} (${type})`)
  return `the learner has only words and formulas in front of them in this whole part. Go through it as they would: where something moves, grows, is compared, or cannot be imagined yet, let them see it at that line${ready.length > 0 ? `, by going on with something from an earlier part (${ready.join(', ')}) or by drawing something new` : ''}`
}
