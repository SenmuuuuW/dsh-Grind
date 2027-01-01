/** 把讲过的步子叠成画面：每样东西身上带着后来加给它的圈、数值和位置。纯函数，退回上一步就是少叠一步。 */
import type {
  Action, Chalk, Revise, AdjustAction, AreaAction, AskAction, BarsAction, BraceAction, CircuitAction, ClipAction, CrossAction, CurveAction, DeriveAction, DiagramAction, ExamAction, FillAction, GrowAction, LightAction, MarkAction,
  MoleculeAction, Rewire, Schematic, PageAction, PictureAction, PlaneAction, PlotAction, PointAction, PhysicsAction, TuneAction, RayAction, SceneAction, SendAction, SetAction, Segment, TableAction, TermAction, TimelineAction, TransformAction, VectorAction, VersusAction, WriteAction,
} from '../../model/lecture/types.js'
import { FIGURES, SHEETS } from './views/piles.js'
import { boardThrough } from '../../model/lecture/board-through.js'
import { flat } from '../../model/lecture/bits.js'
import { saysPicture } from '../../model/lecture/bring.js'
import { fnName } from '../../model/lecture/fn-name.js'
import { filledIn, valuesIn } from '../../model/lecture/found.js'
import { grown, type ScenePart } from '../../model/lecture/scene.js'
import { SIGHTS } from '../../model/lecture/seen.js'
import { stepActions, stepKey } from '../../model/lecture/types.js'
import type { Beat } from './order.js'

export interface At<T> { readonly action: T; readonly beat: number }
/** 圈，和后面要在圈边上写一句的几处：先把地方留好。 */
interface Marks { readonly marks: At<MarkAction>[]; readonly planned: readonly MarkAction[] }
/**
 * 板上的一样东西。`at`：它在哪一段的第几步（`段 id:第几步`），圈它、翻到它都靠这个认。
 * `beat`：第几拍画出来的；-1 是从前面几段接过来的一份，一露面就已经画好。
 * `crossed`：在第几拍把整样划掉。`slip`：是导师自己讲错了；没有就是故意演示的错法。
 */
export type Item = Made & { readonly at: string; crossed?: number; slip?: boolean }
type Made =
  /** `planned`：后面要在圈边上写一句的几处，先把地方留好。 */
  | { readonly kind: 'write'; readonly beat: number; readonly action: WriteAction; readonly marks: At<MarkAction | CrossAction>[]; readonly planned: readonly MarkAction[] }
  | { readonly kind: 'term'; readonly beat: number; readonly action: TermAction } & Marks
  | { readonly kind: 'brace'; readonly beat: number; readonly action: BraceAction } & Marks
  | { readonly kind: 'versus'; readonly beat: number; readonly action: VersusAction } & Marks
  | { readonly kind: 'page'; readonly beat: number; readonly action: PageAction; readonly marks: At<MarkAction>[] }
  | { readonly kind: 'exam'; readonly beat: number; readonly action: ExamAction; readonly marks: At<MarkAction>[] }
  | { readonly kind: 'clip'; readonly beat: number; readonly action: ClipAction; readonly marks: At<MarkAction>[] }
  | { readonly kind: 'diagram'; readonly beat: number; readonly action: DiagramAction; readonly sends: At<SendAction>[]; readonly sets: At<SetAction>[]; readonly planned: readonly SetAction[] }
  | { readonly kind: 'plot'; readonly beat: number; readonly action: PlotAction; readonly points: At<PointAction>[]; readonly curves: At<CurveAction>[]; readonly areas: At<AreaAction>[]; readonly planned: readonly (CurveAction | PointAction)[] }
  | { readonly kind: 'derive'; readonly beat: number; readonly action: DeriveAction } & Marks
  | { readonly kind: 'plane'; readonly beat: number; readonly action: PlaneAction; readonly moves: At<VectorAction | TransformAction>[]; readonly planned: readonly (VectorAction | TransformAction)[] }
  | { readonly kind: 'table'; readonly beat: number; readonly action: TableAction; readonly changes: At<LightAction | FillAction>[] }
  | { readonly kind: 'bars'; readonly beat: number; readonly action: BarsAction }
  | { readonly kind: 'timeline'; readonly beat: number; readonly action: TimelineAction }
  | { readonly kind: 'picture'; readonly beat: number; readonly action: PictureAction; readonly marks: At<MarkAction>[] }
  | { readonly kind: 'molecule'; readonly beat: number; readonly action: MoleculeAction; readonly moves: At<AdjustAction>[] }
  | { readonly kind: 'schematic'; readonly beat: number; readonly action: Schematic; readonly moves: At<Rewire>[] }
  | { readonly kind: 'circuit'; readonly beat: number; readonly action: CircuitAction; readonly moves: At<AdjustAction>[] }
  | { readonly kind: 'chalk'; readonly beat: number; readonly action: Chalk; readonly moves: At<Revise>[] }
  /** `again`：后来又拿出来讲过。先只摆条件的那种，到这时才把结果画全。 */
  | { readonly kind: 'physics'; readonly beat: number; readonly action: PhysicsAction; readonly moves: At<TuneAction>[]; again?: boolean }
  | { readonly kind: 'ray'; readonly beat: number; readonly action: RayAction; readonly moves: At<AdjustAction>[] }
  /** 主图：一节课从头长到尾的那一张。 */
  | { readonly kind: 'scene'; readonly beat: number; readonly action: SceneAction; readonly grows: At<GrowAction>[] }
  /** 导师说的那几句话。自己读的时候才摆到板上。 */
  | { readonly kind: 'said'; readonly beat: number; readonly action: { readonly type: 'said'; readonly text: string } }
  | { readonly kind: 'ask'; readonly beat: number; readonly action: AskAction; readonly segmentId: string; readonly reply: string | null | undefined }

/** 连在一起的一组东西：一段课，或者插在中间的一次回答。 */
/** `instant`：选完一项，导师马上接着说的那句，不写板书，把话留在板上。 */
export interface Group { readonly key: string; readonly beat: number; readonly instant?: string; readonly segmentId: string; readonly kind: 'lesson' | 'answer'; readonly title: string; readonly heading: boolean; readonly correction: boolean; readonly items: Item[] }

/** 这一样东西的编号；提问的卡片没有编号。 */
export const idOf = ({ action }: Item): string | undefined => ('id' in action ? action.id : undefined)
/** 给 SVG 里的箭头和裁边当编号：同一张图在板上有好几份，各用各的。 */
export const domId = (at: string): string => at.replace(':', '-')
/** 从前面几段接过来的一份。 */
export const isCopy = ({ beat }: Item): boolean => beat < 0

/** 这一段里后面要对它做的事先看一眼，一开始就留够地方。 */
const later = <T extends Action['type']>({ steps }: Segment, id: string, ...types: T[]): Extract<Action, { type: T }>[] =>
  steps.flatMap(({ do: next }) => (next && 'target' in next && next.target === id && (types as string[]).includes(next.type) ? [next as Extract<Action, { type: T }>] : []))
const notesFor = (segment: Segment, id: string): MarkAction[] => later(segment, id, 'mark').filter(({ note }) => note !== undefined)

/**
 * 照着现在的样子抄一份，接到正在讲的这一段。后面再动，只动新的这份，上面那份留着讲完时的样子。
 * 只为当时那句话做的事不抄：点亮的格子、走在线上的那一小块。
 */
function copied(from: Item, at: string, segment: Segment, borrowed: readonly At<VectorAction | TransformAction>[]): Item {
  const id = idOf(from) ?? ''
  const base = { beat: -1, at }
  switch (from.kind) {
    case 'write': return { ...from, ...base, marks: [...from.marks], planned: notesFor(segment, id) }
    case 'term': return { ...from, ...base, marks: [...from.marks], planned: notesFor(segment, id) }
    case 'brace': return { ...from, ...base, marks: [...from.marks], planned: notesFor(segment, id) }
    case 'versus': return { ...from, ...base, marks: [...from.marks], planned: notesFor(segment, id) }
    case 'derive': return { ...from, ...base, marks: [...from.marks], planned: notesFor(segment, id) }
    case 'page': case 'exam': case 'clip': case 'picture': return { ...from, ...base, marks: [...from.marks] }
    case 'diagram': return { ...from, ...base, sends: [], sets: [...from.sets], planned: later(segment, id, 'set') }
    case 'plot': return { ...from, ...base, points: [...from.points], curves: [...from.curves], areas: [...from.areas], planned: later(segment, id, 'curve', 'point') }
    case 'plane': return { ...from, ...base, moves: [...from.moves, ...borrowed], planned: later(segment, id, 'vector', 'transform') }
    case 'table': return { ...from, ...base, changes: from.changes.filter(({ action }) => action.type === 'fill') }
    case 'schematic': return { ...from, ...base, moves: [...from.moves] }
    case 'molecule': case 'circuit': case 'ray': return { ...from, ...base, moves: [...from.moves] }
    case 'chalk': return { ...from, ...base, moves: [...from.moves] }
    case 'physics': return { ...from, ...base, moves: [...from.moves], again: true }
    case 'scene': return { ...from, ...base, grows: [...from.grows] }
    default: return { ...from, ...base }
  }
}

/**
 * 叠成一组一组的板书。
 *
 * 学的人眼睛在正在讲的这一段，所以这一段要用到前面画过的东西时，就接一份过来，摆在这一段里，不用往回翻。
 * 这一段先要看的那张图，一开头就摆好；别的讲到了才接，挨着正在讲的话。
 * 插话的回答里多画的几笔只留在那份回答里，接回课里的还是课上的样子。
 *
 * `spoken`：把导师说的话也摆上去，自己读的人用。先说后写的，话在板书上面；说的是一张图，话在图下面，跟着图走。
 * `narrow`：窄板子上图和字排成一列，图底下写了好些字就看不见图了；再讲到它时在下面重摆一张。宽板子上图一直停在旁边，不用。
 */
export function foldBoard(beats: readonly Beat[], segments?: readonly Segment[], spoken = false, narrow = false): Group[] {
  let source = segments
  const { draw, say, groups } = board(segment => {
    // 只在答到这一问时回看它用到的对象。退回前一段后，举手那一帧可能已不在当前播放列表里。
    source ??= [...new Set(beats.map(b => b.segment))]
    const wanted = new Set(segment.steps.flatMap(stepActions).flatMap(a => 'target' in a ? [a.target] : []))
    const saved = board()
    if (!wanted.size) return saved.latest
    const parts = boardThrough(source, segment.frame, segment.seq)
    for (const part of parts) {
      // 只在这张临时白板上合起举手帧的祖先链。借来的笔画早已画完，不套用插入位置的时钟。
      const layer = { ...part, kind: 'lesson' as const }
      part.steps.forEach((step, index) => {
        for (const action of stepActions(step)) {
          const id = 'id' in action ? action.id : 'target' in action ? action.target : undefined
          if (!id || !wanted.has(id)) continue
          if ('guess' in action && action.guess && !Object.hasOwn(part.guesses ?? {}, id)) continue
          saved.draw({ segment: layer, index, key: stepKey(part.id, index) }, -1, action, step.beside === action)
        }
      })
    }
    return saved.latest
  }, narrow)
  beats.forEach((b, i) => {
    const { do: action, beside } = b.step
    const under = spoken && [beside, action].some((a) => a !== undefined && ('target' in a || FIGURES.has(a.type) || SHEETS.has(a.type)))
    if (spoken && !under) say(b, i)
    if (beside) draw(b, i, beside, true)
    draw(b, i, action, false)
    if (under) say(b, i)
    if (b.step.accent) draw(b,i,b.step.accent,false)
  })
  return groups
}

/** 占多高，按几行字算，够判断图有没有被顶出去就行。 */
function linesOf({ action }: Item): number {
  switch (action.type) {
    case 'write': return action.text.split('\n').length
    case 'derive': return action.lines.reduce((sum, { tex }) => sum + (/\\(?:d?frac|int|sum|prod|lim)/.test(tex) ? 1.7 : 1.1), 0)
    // 选项短的两个一排
    case 'ask': return 3.5 + (action.options ?? []).length * ((action.options ?? []).some((one) => one.length > 24) ? 1.2 : 0.65)
    case 'said': return Math.ceil(action.text.length / 40)
    case 'term': return 3
    default: return 5
  }
}
/** 图底下又写了这么多行，图多半已经不在眼前。 */
const OUT_OF_SIGHT = 5
/** 图缩到最小以后，一屏里还放得下这么多行。 */
const WITH_CARD = 9.5
/** 能重摆一张的图。表格要接着往里填，实验和主图有自己的摆法，都留在原处。 */
const AGAIN: ReadonlySet<string> = new Set<Item['kind']>(['plot', 'plane', 'diagram', 'molecule', 'circuit', 'schematic', 'ray'])
/** `under`：接着还要摆一张这么高的题卡，图、中间的字和题要一起看得见。 */
const buried = ({ items }: Group, item: Item, under = 0): boolean => {
  const between = items.slice(items.indexOf(item) + 1).reduce((sum, one) => sum + linesOf(one), 0)
  return AGAIN.has(item.kind) && (between >= OUT_OF_SIGHT || (between > 0 && between + under > WITH_CARD))
}

/** 这些接着用时只会往上添字，上面不用再留一份旧的。图会被改样子，旧的那张留着好对照。 */
const CARRIED: ReadonlySet<string> = new Set<Item['kind']>(['table', 'write', 'term', 'brace', 'versus', 'derive'])

const words = (value: unknown): string[] => (typeof value === 'string' ? [value] : value !== null && typeof value === 'object' ? Object.values(value).flatMap(words) : [])
const THIS_CIRCUIT = /[这该此那](?:一?[个张块])?新?(?:的)?电路|电路[图里中]|\b(?:this|the|that) circuit\b/i
/** 题里提到了图上写着的东西（曲线的式子、节点的名字），问的就是这张图。 */
function about(question: string, item: Item): boolean {
  if ((item.kind === 'schematic' || item.kind === 'circuit') && THIS_CIRCUIT.test(question)) return true
  const asked = flat(question)
  const drawn = [item.action, ...('curves' in item ? item.curves.map(({ action }) => action) : 'moves' in item ? item.moves.map(({ action }) => action) : [])]
  const names = new Set(drawn.flatMap(({ type: _type, ...rest }) => [...words({ ...rest, id: 0, target: 0 }), ...('fn' in rest && typeof rest.fn === 'string' ? [fnName(rest.fn)] : [])]).map(flat))
  const found = [...names].filter((name) => name.length >= 2 && asked.includes(name))
  return found.length >= 2 || found.some((name) => name.length >= 4)
}

function board(restore?: (segment: Segment) => Map<string, Item>, narrow = false) {
  const groups: Group[] = []
  const titled = new Set<string>()
  /** 每样东西课上最新的那一份。 */
  const latest = new Map<string, Item>()
  // 已经讲到的勘误也适用于排在后面、还没第一次画出来的东西。
  const corrected = new Map<string, At<CrossAction>[]>()
  const strike = (one: Item, { action, beat }: At<CrossAction>, slip = true): void => {
    if (action.snippet === undefined) Object.assign(one, { crossed: beat, slip })
    else if (one.kind === 'write') one.marks.push({ action, beat })
  }
  /** 回答里在坐标平面上添的箭头：后面的课要是拿它来拼，就把它也接过来。 */
  const extra = new Map<string, At<VectorAction | TransformAction>[]>()
  const inside = ({ items }: Group, id: string): Item | undefined => items.findLast((item) => idOf(item) === id)
  const branches = new Map<string,Map<string,Item>>()
  function branch(segment:Segment) {
    if (segment.kind==='lesson') return
    if (!branches.has(segment.id)) {
      const parent=segment.anchor?.split(':')[0]
      branches.set(segment.id, segment.frame && restore ? restore(segment) : new Map(parent ? branches.get(parent) : undefined))
    }
    return branches.get(segment.id)
  }
  const bring = (group: Group, segment: Segment, id: string, key: string, look?: number): Item | undefined => {
    const there = inside(group, id)
    const here = there && look !== undefined && narrow && buried(group, there, look) ? undefined : there
    const path=branch(segment)
    const from = there ?? path?.get(id) ?? (segment.frame && path ? undefined : latest.get(id))
    if (here || !from) return here
    let borrowed: At<VectorAction | TransformAction>[] = []
    if (from.kind === 'plane' && !segment.frame && extra.has(id)) {
      const wanted = new Set(later(segment, id, 'vector').flatMap(({ from: tail, combo = [] }) => [...(tail === undefined ? [] : [tail]), ...combo.map(({ of }) => of)]))
      const known = new Set([...from.action.vectors, ...from.moves.flatMap(({ action }) => (action.type === 'vector' ? [action] : [])), ...later(segment, id, 'vector')].map(({ name }) => name))
      borrowed = extra.get(id)!.filter(({ action }) => action.type === 'vector' && wanted.has(action.name) && !known.has(action.name))
    }
    // 上一段最后摆的就是它，一抬眼还在：挪下来接着用，不然两份一样的紧挨着。圈过、画过的也跟着走
    const last = groups.at(-2)
    const carried = CARRIED.has(from.kind) && group.kind === 'lesson' && group.items.length === 0 && last?.kind === 'lesson' && last.items.length > 1 && last.items.at(-1) === from
    if (carried) last.items.pop()
    const copy = copied(from, carried ? from.at : key, segment, borrowed)
    group.items.push(copy)
    // 勘误里新写的图属于正文，试调的旧图仍留在这份回答。
    if (group.kind === 'lesson' || (segment.correction && segment.steps.some(s => stepActions(s).some(a => 'id' in a && a.id === id)))) latest.set(id, copy)
    if (segment.frame || copy.kind === 'chalk' || copy.kind === 'schematic') path?.set(id, copy)
    return copy
  }
  const draw = ({ segment, key: base, index }: Pick<Beat, 'segment' | 'key' | 'index'>, beat: number, action: Action | undefined, side: boolean) => {
    const key = side ? base + ':v' : base
    let group = groups.at(-1)
    if (group?.segmentId !== segment.id) {
      group = { key: base, beat, ...(segment.instant ? { instant: segment.steps.map(({ say }) => say).join(' ') } : {}), segmentId: segment.id, kind: segment.kind, title: segment.title, heading: !titled.has(segment.id), correction: segment.correction === true, items: [] }
      titled.add(segment.id)
      groups.push(group)
      const visible = segment.frame ? branch(segment) ?? latest : latest
      const sight = (a: Action) => SIGHTS.has('target' in a ? visible.get(a.target)?.kind ?? '' : a.type)
      const seen = segment.steps.findIndex((s, i) => i >= index && stepActions(s).some(sight))
      const ahead = segment.steps[seen]
      const first = ahead && stepActions(ahead).find(sight)
      if (first && 'target' in first) bring(group, segment, first.target, stepKey(segment.id, seen) + (first === ahead?.beside ? ':v' : ''))
    }
    if (!action) return
    if (action.type === 'ask') {
      const drawn = group.items.findLast(({ kind }) => FIGURES.has(kind))
      if (drawn && (saysPicture(action.question) || about(action.question, drawn))) bring(group, segment, idOf(drawn) ?? '', key + ':v', linesOf({ kind: 'ask', action } as Item))
    }
    const target = 'target' in action ? bring(group, segment, action.target, key, action.type === 'cross' ? undefined : 0) : undefined
    const marks = (id: string) => ({ marks: [], planned: notesFor(segment, id) })
    let item: Made | undefined
    switch (action.type) {
      case 'write': item = { kind: 'write', beat, action, ...marks(action.id) }; break
      case 'term': item = { kind: 'term', beat, action, ...marks(action.id) }; break
      case 'brace': item = { kind: 'brace', beat, action, ...marks(action.id) }; break
      case 'versus': item = { kind: 'versus', beat, action, ...marks(action.id) }; break
      case 'page': item = { kind: 'page', beat, action, marks: [] }; break
      case 'exam': item = { kind: 'exam', beat, action, marks: [] }; break
      case 'clip': item = { kind: 'clip', beat, action, marks: [] }; break
      case 'derive': item = { kind: 'derive', beat, action, ...marks(action.id) }; break
      case 'bars': item = { kind: 'bars', beat, action }; break
      case 'timeline': item = { kind: 'timeline', beat, action }; break
      case 'picture': item = { kind: 'picture', beat, action, marks: [] }; break
      case 'diagram': item = { kind: 'diagram', beat, action, sends: [], sets: [], planned: later(segment, action.id, 'set') }; break
      case 'plot': item = { kind: 'plot', beat, action, points: [], curves: [], areas: [], planned: later(segment, action.id, 'curve', 'point') }; break
      case 'plane': item = { kind: 'plane', beat, action, moves: [], planned: later(segment, action.id, 'vector', 'transform') }; break
      case 'table': item = { kind: 'table', beat, action, changes: [] }; break
      case 'molecule': item = { kind: 'molecule', beat, action, moves: [] }; break
      case 'schematic': item = { kind: 'schematic', beat, action, moves: [] }; break
      case 'rewire': if (target?.kind === 'schematic') target.moves.push({action,beat}); break
      case 'circuit': item = { kind: 'circuit', beat, action, moves: [] }; break
      case 'chalk': item = { kind: 'chalk', beat, action, moves: [] }; break
      case 'revise': if (target?.kind === 'chalk') target.moves.push({ action, beat }); break
      case 'physics': item = { kind: 'physics', beat, action, moves: [] }; break
      case 'tune': if (target?.kind === 'physics') target.moves.push({ action, beat }); break
      case 'ray': item = { kind: 'ray', beat, action, moves: [] }; break
      case 'scene': item = { kind: 'scene', beat, action, grows: [] }; break
      case 'ask': item = { kind: 'ask', beat, action, segmentId: segment.id, reply: segment.reply }; break
      // 接过来就看得见了，别的不用做
      case 'show': if (target?.kind === 'physics') target.again = true; break
      case 'adjust': if (target?.kind === 'molecule' || target?.kind === 'circuit' || target?.kind === 'ray') target.moves.push({ action, beat }); break
      case 'grow': if (target?.kind === 'scene') target.grows.push({ action, beat }); break
      case 'mark': if (target && 'marks' in target) target.marks.push({ action, beat }); break
      case 'cross':
        // 讲错了的，每一份都要划掉：上面那份不划，往回翻的人就会照着错的记
        if (segment.correction && !latest.has(action.target)) corrected.set(action.target, [...(corrected.get(action.target) ?? []), { action, beat }])
        for (const one of groups.flatMap(({ items }) => items)) {
          if (idOf(one) === action.target) strike(one, { action, beat }, segment.correction === true)
        }
        break
      case 'send': if (target?.kind === 'diagram') target.sends.push({ action, beat }); break
      case 'set': if (target?.kind === 'diagram') target.sets.push({ action, beat }); break
      case 'point': if (target?.kind === 'plot') target.points.push({ action, beat }); break
      case 'curve': if (target?.kind === 'plot') target.curves.push({ action, beat }); break
      case 'area': if (target?.kind === 'plot') target.areas.push({ action, beat }); break
      case 'vector': case 'transform':
        if (target?.kind !== 'plane') break
        target.moves.push({ action, beat })
        if (group.kind === 'answer') extra.set(action.target, [...(extra.get(action.target) ?? []), { action, beat }])
        break
      case 'light': case 'fill': if (target?.kind === 'table') target.changes.push({ action, beat }); break
    }
    if (item) {
      const made: Item = { ...item, at: key }
      group.items.push(made)
      if ('id' in action) {
        for (const mark of corrected.get(action.id) ?? []) strike(made, mark)
        const local = segment.kind === 'answer' && (segment.frame || made.kind === 'chalk' || made.kind === 'schematic')
        if (local) branch(segment)?.set(action.id, made)
        if (!local || segment.correction) latest.set(action.id, made)
      }
    }
    settle(group, segment, action, beat)
  }
  /** 图上写着「N = ?」，这一步算出来了：把数补到最近那张图上，不等导师回头改。 */
  const settle = (group: Group, segment: Segment, action: Action, beat: number): void => {
    const now = valuesIn(action)
    if (now.length === 0) return
    const sceneIn = (one: Group) => one.items.findLast((item) => item.kind === 'scene')
    const own = sceneIn(group)
    const scene = own ?? (group.kind === 'lesson' ? groups.findLast((one) => one.kind === 'lesson' && sceneIn(one)) : undefined)?.items.findLast((item) => item.kind === 'scene')
    if (scene?.kind !== 'scene') return
    const parts = scene.grows.reduce<readonly ScenePart[]>((all, one) => grown(all, one.action), scene.action.parts)
    const change = filledIn(parts, now, segment.steps.flatMap(stepActions).flatMap(valuesIn), own !== undefined)
    if (change.length > 0) scene.grows.push({ action: { type: 'grow', target: scene.action.id, change }, beat })
  }
  /** 导师说的那句话，自己读的人摆在板上看。 */
  const say = (beat: Pick<Beat, 'segment' | 'key' | 'index' | 'step'>, i: number): void => {
    draw(beat, i, undefined, false)
    if (!beat.segment.instant && beat.step.say.trim()) groups.at(-1)!.items.push({ kind: 'said', beat: i, at: `${beat.key}/said`, action: { type: 'said', text: beat.step.say } })
  }
  return { draw, say, groups, latest }
}

/** 正在讲的这一步动的是板上哪一份（它的 `at`），画面要滚到它那里。`instant` 的那句话用它那一组的 `key`。 */
export function focusOf(groups: readonly Group[], beats: readonly Beat[], active: number): string | undefined {
  for (let i = active; i >= 0; i -= 1) {
    const group = groups.findLast(({ beat }) => beat <= i)
    if (!group) return undefined
    if (group.instant !== undefined) return group.key
    const { step, key } = beats[i]!
    const made = step.beside ?? step.do
    if (step.beside && 'id' in step.beside) return key + ':v'
    if (made && ('id' in made || made.type === 'ask')) return key
    const moved = made && 'target' in made ? group.items.findLast((item) => idOf(item) === made.target) : undefined
    if (moved) return moved.at
    // 这一段刚开头，还没画新的：看接过来的那一份
    const brought = i === group.beat ? group.items.find(isCopy) : undefined
    if (brought) return brought.at
  }
  return undefined
}

/** 正讲的这句话在说哪张图：这一段里最近动过的那张；还没动过，就是接过来的那张。画面滚动时带着它一起露出来。 */
export function pictureOf(groups: readonly Group[], beats: readonly Beat[], active: number, drawn: ReadonlySet<string>): string | undefined {
  const group = groups.findLast(({ beat }) => beat <= active)
  const pictures = group?.items.filter(({ kind }) => drawn.has(kind)) ?? []
  for (let i = active; group && i >= group.beat; i -= 1) {
    const made = beats[i]!.step.beside ?? beats[i]!.step.do
    const id = made && ('target' in made ? made.target : 'id' in made ? made.id : undefined)
    const item = id === undefined ? undefined : pictures.findLast((one) => idOf(one) === id)
    if (item) return item.at
  }
  return pictures.find(isCopy)?.at
}
