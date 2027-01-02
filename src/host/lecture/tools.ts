/**
 * 讲课的工具 `whiteboard_teach`：收下一小段课，检查通过才上板。找图片的在 `pictures-tool.ts`，听学习者讲的在 `listen-tool.ts`。
 *
 * - 只给正在上课的会话，普通对话和复习考试里看不到它。
 * - 写错了就退回，说清每一处怎么改；同一会话连着两次改不对，第三次去掉画不出来的动作，不靠画面的话照讲。
 * - 这里不执行模型写的任何代码：动作只有固定几种，画面全部由程序画。
 */
import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import type { ScopeKey } from '@deepseek-ai/dsh-scope'
import { handFrame, handFrameIssue } from '../../model/lecture/hand-frame.js'
import { takeCues, type Cues } from './semantic-position.js'
import { resolveEdits } from './board-references.js'
import { LocalDrafts } from './rejected.js'
import { teachParameters } from './teach-form.js'
import type { ToolDefinition, ToolRegistry, ToolRunContext } from '@deepseek-ai/dsh-tools'
import katex from 'katex'
import { struck } from '../../model/text.js'
import { lessonKey, splitKey } from '../../model/course/types.js'
import { soundFix, wrongWork } from '../../model/lecture/worked.js'
import { meanDirection } from '../../model/lecture/mean-direction.js'
import { answerConflicts } from '../../model/lecture/ask.js'
import { actionsOf, checkSteps, elementsOf, issueLines } from '../../model/lecture/check.js'
import { codeLine } from '../../model/lecture/code-line.js'
import { salvage } from '../../model/lecture/salvage.js'
import type { CheckInput, Element } from '../../model/lecture/check.js'
import { listeningMs, nextHint, progressOf, playedParts } from '../../model/lecture/guide.js'
import { handsOf, pending } from '../../model/lecture/pending.js'
import { cardNeeds, cardWords, openingAnswer } from './opening.js'
import { unpackDraft } from './unpack.js'
import { MAX_STEPS, TeachArgsSchema } from '../../model/lecture/schema.js'
import type { TeachArgs } from '../../model/lecture/schema.js'
import { openRetell } from '../../model/lecture/retell.js'
import { modelOf } from '../../model/lecture/physics/registry.js'
import { broughtAlong } from '../../model/lecture/bring.js'
import { unechoed } from '../../model/lecture/echo.js'
import { CALM_MS, unshown } from '../../model/lecture/seen.js'
import { spokenAdvice } from '../../model/lecture/spoken.js'
import { pacing, reminders } from '../../model/lecture/turns.js'
import { cardOf, checkTalk } from '../../model/lecture/talk.js'
import { mended } from '../../model/lecture/said.js'
import type { LectureView, Step } from '../../model/lecture/types.js'
import type { AskEfforts } from './effort.js'
import { createListenTool } from './listen-tool.js'
import { mendAction, mendPour, mendQuestion } from './mend.js'
import { mixedAsk } from './mix.js'
import { salvageFixes } from '../../model/lecture/ask.js'
import { isVirtualAgent } from '../backend/types.js'
import { hasLooked } from '../book/looked.js'
import type { Pictures } from './pictures.js'
import { createPictureTool } from './pictures-tool.js'
import { liveFacts } from './live-board.js'
import { drawingIssue, drawingNudge } from './nudge.js'
import { measurements } from './physics.js'
import { TOOL_DESCRIPTION } from './protocol.js'
import { boardsForAnswer, discardable } from './standing.js'
import type { LectureStore } from './store.js'
import { unwrap } from './tool-spec.js'
export const TOOL_NAME = 'whiteboard_teach'
/** 前两次退回重写，第三次开始尽量救。 */
const STRICT_TRIES = 2
export function checkTex(tex: string): string | null {
  // 写的是程序，照原样摆上去，不归公式管
  if (codeLine(tex) !== undefined) return null
  try {
    katex.renderToString(tex, { throwOnError: true, strict: 'ignore', trust: false, output: 'mathml' })
    return null
  } catch (error) {
    return (error instanceof Error ? error.message : String(error)).replace(/^KaTeX parse error:\s*/, '').slice(0, 160)
  }
}
/** 导师照抄教材时带进来的、拆成两截的「≠」，每一处文字都拼回去。 */
const whole = (value: unknown): unknown => (typeof value === 'string' ? struck(value)
  : Array.isArray(value) ? value.map(whole)
    : typeof value === 'object' && value !== null ? Object.fromEntries(Object.entries(value).map(([key, one]) => [key, whole(one)])) : value)

function tidy(sent: unknown): unknown {
  const raw = whole(sent)
  if (typeof raw !== 'object' || raw === null) return raw
  const steps = unwrap((raw as { steps?: unknown }).steps)
  if (!Array.isArray(steps)) return raw
  const { card: written, wonder, notes: sheet } = raw as { card?: unknown; wonder?: unknown; notes?: unknown }
  // Some tools emit null placeholders for unused fields. Only omit empty
  // preparation metadata. Actions, answers, quantities and references stay strict.
  const header=(value:unknown)=>{
    const obj=unwrap(value)
    return obj&&typeof obj==='object'&&!Array.isArray(obj)?
      Object.fromEntries(Object.entries(obj).filter(([,v])=>v!==null)):obj
  }
  const [card, notes] = [header(written), header(sheet)]
  return {
    ...raw,
    ...(card == null ? { card: undefined } : { card: typeof card === 'object' && 'words' in card ? { ...card, words: cardWords(unwrap(card.words)), ...('needs' in card ? { needs: cardNeeds(unwrap(card.needs)) } : {}), ...('see' in card ? { see: unwrap(card.see) ?? undefined } : {}) } : card }),
    ...(wonder == null ? { wonder: undefined } : { wonder: unwrap(wonder) }),
    ...(notes == null ? { notes: undefined } : { notes: typeof notes === 'object' ? Object.fromEntries(Object.entries(notes).map(([key, value]) => [key, unwrap(value)])) : notes }),
    steps: mendPour(steps.map((step) => {
      const plain = unwrap(step)
      if (typeof plain !== 'object' || plain === null) return plain
      const { do: action, ...rest } = plain as Record<string, unknown>
      if (typeof rest['say'] === 'string') rest['say'] = mended(rest['say'])
      return action === undefined || action === null ? rest : mendQuestion({ ...rest, do: mendAction(unwrap(action)) })
    })),
  }
}

/** A closing pointer adds no new object or interaction. Preserve its own
 * spoken step instead of discarding the explanation or joining two long lines.
 * The ordinary mark/target checks still run before anything reaches the board. */
function closingPointer(args:TeachArgs){
  const last=args.steps.at(-1)?.do
  if(args.steps.length!==MAX_STEPS.answer+1||last?.type!=='mark')return false
  return args.steps.slice(0,-1).some(step=>step.do?.type==='write'&&step.do.id===last.target&&
    step.do.text.includes(last.snippet))
}

/** 备课卡、现成的问题和课后笔记写歪了，头两次让导师改；再不行就不要它们，课照讲。 */
const ASIDE: ReadonlySet<unknown> = new Set(['card', 'wonder', 'notes'])
function readArgs(raw: unknown, tries: number, damaged: Set<number>, cues: Cues): TeachArgs {
  const args = takeCues(unpackDraft(tidy(raw)), cues)
  let parsed = TeachArgsSchema.safeParse(args)
  // 改了两次图还是写不对，就只拿掉这张图，话照讲，学习者能点一下请导师重画。
  if (tries >= STRICT_TRIES && !parsed.success && args && typeof args === 'object' && 'steps' in args && Array.isArray(args.steps)) {
    for (const {path:[root,index,key]} of parsed.error.issues) {
      if (root!=='steps' || typeof index!=='number' || key!=='do') continue
      const a=args.steps[index]?.do
      if (a && /^(chalk|revise|physics|tune|ray|circuit|schematic|scene|molecule|plane|bars|timeline|diagram|plot|show)$/.test(a.type))
        damaged.add(index)
    }
    if (damaged.size) {
      args.steps=args.steps.map((s,i)=>damaged.has(i)?{...s,do:undefined}:s)
      parsed=TeachArgsSchema.safeParse(args)
    }
  }
  if (tries >= STRICT_TRIES && !parsed.success && parsed.error.issues.every(({ path }) => ASIDE.has(path[0]))) {
    const spoilt = new Set(parsed.error.issues.map(({ path }) => path[0]))
    parsed = TeachArgsSchema.safeParse(Object.fromEntries(Object.entries(args as object).filter(([key]) => !spoilt.has(key))))
  }
  if (parsed.success) {
    // 追问题只是可选增强：逐条清洗，写坏的附件不参与后续校验，也不拒收原题。
    const steps = parsed.data.steps.map((step) => {
      const action = step.do
      if (action?.type !== 'ask' || action.fixes === undefined) return step
      const fixes = salvageFixes(action, action.fixes, soundFix)
      const { fixes: _raw, ...ask } = action
      return { ...step, do: { ...ask, ...(fixes ? { fixes } : {}) } }
    })
    return steps === parsed.data.steps ? parsed.data : { ...parsed.data, steps }
  }
  const problems = parsed.error.issues.slice(0, 8).map((issue) => {
    const [root, index, ...rest] = issue.path
    const where = root === 'steps' && typeof index === 'number' ? `step ${index + 1}${rest.length ? ` ${rest.join('.')}` : ''}` : issue.path.join('.') || 'arguments'
    return `- ${where}: ${issue.message}`
  })
  throw new Error(`rejected, nothing was shown to the learner. Fix and send the whole part again:\n${problems.join('\n')}`)
}

/** 一门课里每一节各有一块白板：由课程说这一段写到哪块上、写完接着做什么。 */
export interface TeachRoute {
  has(sessionId: string): boolean
  /** 没说是哪一节，就是正开着的那一节。那一节还没开始上就报错。 */
  keyOf(sessionId: string, lesson: string | undefined, kind?: 'answer' | 'lesson'): string
  hint(sessionId: string): string
  /** 学习者选的讲法和学法。没说就是 undefined。 */
  ways?(sessionId: string): { way: string | undefined; learn: string | undefined }
  /** 排课时说好这块白板要讲的几个知识点。 */
  points?(board: string): readonly string[]
  /** 排课时说好讲几分钟、听完要能做到什么。逐项过一遍的复习课没有。 */
  planned?(board: string): { readonly minutes: number; readonly goal: string } | undefined
  /** 学科和单元只用来消除歧义。 */
  subject?(board: string): (string | undefined)[]
  /** 学习者带了资料：这几步要用到的书页，和写明第几页以后的步子。 */
  pages?(sessionId: string, steps: readonly Step[], onBoard: ReadonlyMap<string, Element>): Promise<CheckInput['pageOf']>
  /** 学习者带了往年卷子：这几步要用到的题上印着哪些字。 */
  questions?(sessionId: string, steps: readonly Step[], onBoard: ReadonlyMap<string, Element>): Promise<CheckInput['questionOf']>
  /** 这几步要从论文上剪的几块，印着哪些字。 */
  clips?(sessionId: string, steps: readonly Step[], onBoard: ReadonlyMap<string, Element>): Promise<CheckInput['clipOf']>
  named?(sessionId: string, steps: readonly Step[]): Promise<Step[]>
}

/** 自写题可以考以前的课。按被回应的原题取点号范围。合答时一份错点不能同时记给两题。 */
export function missedIn(before: LectureView, replyTo: readonly string[] | undefined, missed: number[], course: TeachRoute): number[] {
  const written = replyTo ? before.segments.filter(s => !s.dropped && replyTo.includes(s.id) && typeof s.reply === 'string') : undefined
  if (written && written.length > 1) throw new Error('rejected: attach missed points to one written answer using replyTo')
  const target = written ? written[0] : progressOf(before).owed
  const question = target?.steps.at(-1)?.do
  const board = before.lecture.sessionId
  const home = question?.type === 'ask' && question.of ? lessonKey(splitKey(board).sessionId, question.of) : board
  const limit = course.points?.(home).length ?? 0
  return missed.filter(point => point <= limit)
}

export function createTeachTool(store: LectureStore, isLinked: (agent: Agent | undefined) => boolean, course?: TeachRoute, pictures?: Pictures, efforts?: Pick<AskEfforts, 'settle'>): ToolDefinition {
  const drafts = new LocalDrafts()
  const failures = new Map<string, number>()
  /** 这一段已经为讲法退过一次的会话。 */
  const nagged = new Set<string>()
  const nudge = drawingNudge()
  return {
    name: TOOL_NAME,
    description: TOOL_DESCRIPTION,
    parameters: teachParameters(),
    output: {
      schema: { type: 'object', additionalProperties: true },
      render: (_args: unknown, value: unknown) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    presentCall: (args) => ({ card: 'generic', title: 'Whiteboard', kind: 'other', rawInput: args }),
    execute: async (raw: unknown, { agent }: ToolRunContext) => {
      if (!agent || !isLinked(agent)) throw new Error('this conversation is not in teaching mode; do not call whiteboard_teach here')
      const sessionId = String(agent.id)
      const inCourse = course?.has(sessionId) === true
      const current = (packet:Record<string,unknown>) => store.need(inCourse
        ? course.keyOf(sessionId, typeof packet.lesson==='string'?packet.lesson:undefined, packet.kind==='answer'?'answer':'lesson')
        : sessionId)
      const draft=drafts.read(agent,raw,current)
      raw=draft.args
      const edited=draft.edits>0
      const tries = edited ? 0 : failures.get(sessionId) ?? 0
      try {
        const damaged = new Set<number>()
        const cues:Cues=new Map()
        const args = readArgs(raw, tries, damaged, cues)
        let { replyTo } = args
        if (replyTo !== undefined && args.kind !== 'answer') throw new Error('rejected: replyTo is only for an answer to a pending request')
        if (args.kind === 'answer' && args.steps.length > MAX_STEPS.answer && !closingPointer(args)) throw new Error(`rejected: an answer has at most ${MAX_STEPS.answer} steps; you sent ${args.steps.length}`)
        const board = inCourse ? course.keyOf(sessionId, args.lesson, args.kind) : sessionId
        const before = store.need(board)
        const direct = !inCourse && openingAnswer(before,args)
        if (direct) args.kind = 'lesson'
        // 查图、页码或术语期间可能有另一问进来。先锁定答谁，写入时再核一次。
        const unbound = args.kind === 'answer' && replyTo === undefined
        if (unbound) {
          replyTo = pending(before).ids
          if (replyTo.length > 1) throw new Error(`rejected: specify replyTo with the pending IDs this answer addresses. Pending: ${JSON.stringify(replyTo)}`)
        }
        if (args.kind === 'answer' && !before.lecture.cursor) throw new Error('rejected: the learner has not started the lesson, so there is nothing to interrupt. If they asked you to explain something in chat, write the whole explanation in your reply now and call no tool. Otherwise send kind "lesson"; to correct a part you prepared, send the parts again and set "replan": true on the first one.')
        // 图先拿到手再上板，不会讲到一半是个空框
        const missing = await pictures?.keep(args.steps.flatMap(({ do: action }) => (action?.type === 'picture' ? [action.pick] : [])))
        // 推倒重排时，作废的那几段上的东西不算在板上，编号也能再用
        const gone = args.replan ? new Set(discardable(before).map(({ id }) => id)) : undefined
        const standing = gone ? before.segments.filter(({ id }) => !gone.has(id)) : before.segments
        const issue = handFrameIssue(before, replyTo)
        if(issue)throw new Error(issue)
        const answering = args.kind === 'answer'
        const frame = answering ? handFrame(before,replyTo) : before
        const prior = answering ? playedParts(frame, progressOf(frame).current)
          : standing.filter(s => !s.dropped && s.kind === 'lesson')
        // Unplayed IDs remain reserved. Their contents cannot supply a target, caption or reading.
        const reserved = new Set(elementsOf(standing).keys())
        const onBoard = answering ? boardsForAnswer(prior) : elementsOf(standing)
        const drawn = actionsOf(answering ? prior : standing)
        const pageOf = inCourse ? await course.pages?.(sessionId, args.steps, onBoard) : undefined
        const questionOf = inCourse ? await course.questions?.(sessionId, args.steps, onBoard) : undefined
        const clipOf = inCourse ? await course.clips?.(sessionId, args.steps, onBoard) : undefined
        // 先放学习者举手时的副本，再在这份图上解析导师的指点和改动。原板书保持不变。
        const edit = answering ? handsOf(frame.lecture).at(-1)?.edit : undefined
        const [lead, ...others] = args.steps
        const draftSteps = edit && lead ? [{ ...lead, beside: edit }, ...others] : args.steps
        const resolved = resolveEdits(draftSteps, onBoard, reserved, cues, answering ? frame.lecture.question : before.lecture.topic)
        const shown = resolved.steps
        const points = inCourse ? course.points?.(board) ?? [] : []
        const subject = inCourse ? course.subject?.(board) ?? [] : []
        const input = { kind: args.kind, steps: shown, onBoard, pageOf, questionOf, clipOf, drawn, reserved, locale: before.lecture.locale, checkTex, checkPick: (pick: string) => (missing ? missing.get(pick) ?? null : 'pictures are not available here; draw instead'), seenPick: (pick: string) => hasLooked(sessionId, pick, 0) }
        const issues = checkSteps(input)
        // 有现成的实验没用上，或者从头到尾没东西看：他手上还有够听的，才请导师补；快听完了、正等着回答，就先照讲，下一段再补
        const opening = args.kind === 'lesson' && !standing.some((part) => part.kind === 'lesson' && !part.dropped)
        const { bare, undrawn } = tries < STRICT_TRIES && !nagged.has(sessionId) ? nudge(`${board} ${before.lecture.createdAt}`, { kind: args.kind, title: args.title, steps: input.steps, last: args.last, onBoard, question: answering ? frame.lecture.question : undefined },
          opening ? before.lecture.topic : '', [before.lecture.topic, ...subject]) : {}
        const calm = args.kind === 'lesson' && listeningMs(before) >= CALM_MS
        // 讲得好不好只退一次：再退，学习者就要一直等着
        const talk = !edited && nagged.has(sessionId) ? [] : checkTalk({ deferCard: direct, kind: args.kind, title: args.title, steps: input.steps, wonder: args.wonder, last: args.last, card: args.card, notes: args.notes, covers: args.covers, strict: (opening || calm) && !nagged.has(sessionId), ...(inCourse ? { ...course.ways?.(sessionId), points } : {}), topic: before.lecture.topic, asked: subject[0], zh: before.lecture.locale === 'zh', before: standing })
        // 备课时自己写下「得亲眼看见」的，到收尾还没摆出来过：也只提一次，它改了主意就照旧
        const missingAtEnd = (steps: Step[]): string => {
          if (args.kind !== 'lesson' || !args.last) return ''
          const parts = [...standing.filter(part => !part.dropped), { ...args, steps }]
          const owes = unshown(args.card ?? cardOf(standing), parts, name => modelOf(name) !== undefined)
          return owes.length ? 'your card says the learner has to see this to get it: ' + owes.map(item => JSON.stringify(item.what) + ' (' + item.with + ')').join(', ') : ''
        }
        const owes = missingAtEnd(input.steps)
        if (owes && calm && !nagged.has(sessionId)) talk.push({ step: 0, message: `${owes}. Show each missing observation at the line that explains it, or in one more part before the last one. Keep the same example and conditions. If the lesson turned out not to need it, send the same part again unchanged` })
        // 讲的、问的是有形状的东西却没画：哪怕他正停下来等，也值得补这一次，没有图他就只能凭空想
        if (undrawn && !nagged.has(sessionId)) talk.push(drawingIssue(undrawn, input.steps.length))
        if (bare && bare !== undrawn && calm && !nagged.has(sessionId)) talk.push(drawingIssue(bare, input.steps.length))
        if (talk.length > 0) nagged.add(sessionId)
        let steps = input.steps
        let dropped: number[] = []
        let lost: number[] = []
        if (issues.length + talk.length > 0) {
          const isLab = ({ step }: { step: number }) => {
            const a = input.steps[step - 1]?.do
            return a?.type === 'physics' || a?.type === 'tune'
          }
          // 参数不成立时，一次说全，再交还不成立就保住能用的板书。其余校验仍按原来的次数。
          const labOnly = issues.length > 0 && issues.every(isLab)
          if (tries < (labOnly ? 1 : STRICT_TRIES) || issues.some(issue => issue.factual)) {
            const how = issues.some(isLab)
              ? " Keep the learner's numbers and units. If these conditions do not fit this model, use ordinary board actions for this part, without the experiment or its tune steps."
              : ''
            throw new Error(`rejected, nothing was shown to the learner. Fix and send the whole part again:${how}\n${issueLines([...issues, ...talk].sort((a, b) => a.step - b.step))}`)
          }
          ;({ steps, dropped, lost } = salvage(input))
        }
        // 写坏了的图拿掉以后，这一步标成「少了画面」，学习者能请导师重画
        const redraw = [...damaged].flatMap((from) => {
          const line = input.steps[from]?.say ?? ''
          const index = steps === input.steps ? from : steps.findIndex(({ say }) => say === line)
          if (index < 0) return []
          if (!lost.includes(index)) lost.push(index)
          if (!dropped.includes(from + 1)) dropped.push(from + 1)
          return [{ index, line }]
        })
        const tidy = unechoed(args.kind === 'lesson' ? broughtAlong(steps, standing, onBoard) : steps)
        steps = input.steps === steps ? (input.steps = tidy) : tidy
        // 课程术语标注会复制数组，但不会改变已经核验过的绘图动作。
        const complete = steps === input.steps
        if (inCourse && course.named) steps = await course.named(sessionId, steps)
        // 校验最终会存下来的句子。保底去掉了动作也可能令原先的划线失效。
        const facts = [...wrongWork(steps, args.notes), ...meanDirection(steps, before.lecture.topic, answering ? frame.lecture.question : undefined)]
        if (facts.length) throw new Error('rejected, nothing was shown to the learner. Fix these calculations before sending again:\n' + issueLines(facts))
        const conflicts = answerConflicts(steps)
        if (conflicts.length) throw new Error('rejected, nothing was shown to the learner. ' + conflicts.join('\n'))
        // 只有改动正式板书才自动算更正。答疑里现写现划的学生错例不能因此随课分享。
        const crossed = new Set(steps.flatMap(({ do: a }) => a?.type === 'cross' ? [a.target] : []))
        const correction = args.correction === true || (crossed.size > 0 && standing.some((part) =>
          !part.dropped && (part.kind === 'lesson' || part.correction) &&
          actionsOf([part]).some(a => 'id' in a && crossed.has(a.id))))
        if (unbound && JSON.stringify(replyTo) !== JSON.stringify(pending(store.need(board)).ids)) {
          throw new Error('rejected: pending requests changed while preparing this answer. Nothing was shown. Check the current board and specify replyTo for the request you are answering.')
        }
        const missed = args.missed?.length && inCourse ? missedIn(before, replyTo, args.missed, course) : args.missed
        const { segment, view, discarded } = await store.addSegment(board, { forLecture: before.lecture.createdAt, emptyOnly:direct, correction, ...(replyTo !== undefined ? { replyTo } : {}), more: args.more, kind: args.kind, title: args.title, steps: mixedAsk(steps), lost, redraw, covers: args.covers, missed, wonder: args.wonder, card: args.card, sheet: args.notes, last: args.last === true, replan: gone })
        // 答完了：下一步起换回这门课原来的推理等级
        efforts?.settle(splitKey(sessionId).sessionId)
        const readings = measurements(steps, onBoard)
        const drawings = liveFacts(steps, onBoard)
        const advice = !calm && [bare, complete ? owes : missingAtEnd(steps)].filter(Boolean).join('. ')
        const look = advice && `This part was accepted, but ${advice}.${args.last ? ' Keep the lesson as sent. If asked, use the original example and conditions.' : ' Do that in the next part.'}`
        drafts.clear(agent)
        const voice = spokenAdvice(steps)
        const onCard = args.kind === 'lesson' && !args.last ? args.card ?? cardOf(before.segments) : null
        const pace = inCourse && args.kind === 'lesson' && !args.last ? pacing(course.planned?.(board), before.segments, steps) : undefined
        failures.delete(sessionId)
        nagged.delete(sessionId)
        return JSON.parse(JSON.stringify({
          ok: true, part: segment.id, kind: segment.kind, title: segment.title, steps: steps.length,
          ...(resolved.details.length&&complete?{ references:resolved.details }:{}),
          ...(edited ? { repaired: 'Applied the changed steps to the same draft. Rechecked the entire part.' } : {}),
          ...(direct ? { opening: 'This was the question that opened the lesson. Saved it as lesson, not a reply. Keep its drawing and ids. Include your card in the next lesson part if missing.' } : {}),
          ...(readings.length ? { readings } : {}),
          ...(drawings.length ? { drawings } : {}),
          ...(segment.correction ? { correction: true } : {}),
          ...(args.last && args.kind === 'answer' && !progressOf(view).complete ? { notEnded: '"last" and "notes" were left out: this answer does not end the lesson. Send them with the lesson part that does.' } : {}),
          ...(dropped.length ? { droppedActions: dropped, note: 'These steps had drawings that could not be shown. Lines that pointed at them were replaced by a short notice, and the learner has a button to ask for the picture again. When they ask, draw it in a simpler way, with a new id.' } : {}),
          ...(discarded.length ? { discarded } : {}),
          ...(look ? { look } : {}),
          ...(voice ? { voice } : {}),
          ...(onCard === null ? {} : reminders(onCard, before.segments, { title: args.title, steps })),
          ...(pace ? { pace } : {}),
          next: inCourse ? course.hint(sessionId) : nextHint(view),
        })) as Record<string, unknown>
      } catch (error) {
        failures.set(sessionId, tries + 1)
        throw drafts.remember(agent,raw,current,error,draft.edits)
      }
    },
  } as ToolDefinition
}

/** 按会话开放工具：宿主问「这个 Agent 有哪些工具」时，没开课或不在教学模式的会话得到空列表。 */
export function createRegistry(ctx: Context, store: LectureStore, isActive: (sessionId: string) => boolean = () => true, course?: TeachRoute, pictures?: Pictures, efforts?: Pick<AskEfforts, 'settle'>): Pick<ToolRegistry, 'get' | 'getAll'> {
  const lectures = new WeakMap<ScopeKey, string>()
  const refresh = (agent: Agent): void => { const id = String(agent.id); if (store.has(id) || course?.has(id)) lectures.set(agent, id); else lectures.delete(agent) }
  const idOf = (scope: ScopeKey): string | undefined => lectures.get(scope) ?? (isVirtualAgent(scope) && (store.has(String((scope as Agent).id)) || course?.has(String((scope as Agent).id))) ? String((scope as Agent).id) : undefined)
  const teaching = (scope: ScopeKey): boolean => { const id = idOf(scope); return id !== undefined && isActive(id) }
  ctx.on('agent/created', ({ agent }) => { refresh(agent); return undefined })
  ctx.on('domain/changed', ({ domain, table, key }) => {
    if (!(domain === 'wblecture' && table === 'lectures') && !(domain === 'dtcourse' && table === 'courses')) return
    const agent = ctx.get('agents')?.get(key as Agent['id'])
    if (agent) refresh(agent)
  })
  for (const agent of ctx.get('agents')?.list() ?? []) refresh(agent)
  const linked = (agent: Agent | undefined): boolean => agent !== undefined && teaching(agent)
  const teach = createTeachTool(store, linked, course, pictures, efforts)
  /** 这个会话正开着的那块白板。一门课里还没打开哪一节，就没有。 */
  const boardOf = (id: string): string | undefined => { if (course?.has(id) !== true) return id; try { return course.keyOf(id, undefined) } catch { return undefined } }
  const find = pictures && createPictureTool(ctx, pictures, linked, (id) => boardOf(id) ?? id)
  const listen = createListenTool(store, linked, boardOf, (id) => { efforts?.settle(id); return course?.has(id) === true ? course.hint(id) : nextHint(store.need(id)) })
  /** 学习者刚讲完、等着导师听的时候，才给听讲的工具。 */
  const telling = (scope: ScopeKey): boolean => { const board = boardOf(idOf(scope) ?? ''); const view = board === undefined ? undefined : store.view(board); return view !== undefined && openRetell(view.lecture) !== undefined }
  // 学习者把网上找图关掉了，导师就看不到找图的工具
  const getAll = (scope?: ScopeKey): ToolDefinition[] => (scope === undefined || teaching(scope) ? [teach, ...(find && pictures.on ? [find] : []), ...(scope !== undefined && telling(scope) ? [listen] : [])] : [])
  return { getAll, get: (name, scope) => getAll(scope).find((tool) => tool.name === name) }
}
