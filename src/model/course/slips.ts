/**
 * 每个知识点错过几次，错在哪。
 *
 * 课上选错的、小测答错的、以后的课里考到它又答错的、自己写的回答里讲错的，原来散在四处，谁也看不出是同一个地方在反复错。
 * 这里把它们按「哪一节的第几个知识点」归到一起。只摆事实，不打分。
 */
import { hasPicture, pictureLine, pictureOf } from './figure.js'
import type { Pictured } from './figure.js'
import { explicitVerdict, judged, NO_RIGHT, rightOf } from '../lecture/ask.js'
import type { AskAction, LectureView, Segment } from '../lecture/types.js'
import { isRight, textOf } from './picks.js'
import type { PlanLesson, Quiz } from './types.js'

export interface Slip extends Pictured {
  /** 是在哪一节里错的。 */
  readonly in: string
  readonly on: 'board' | 'quiz' | 'words'
  readonly question: string
  /** 选了什么，或者自己写了什么；null 是「说不准」。 */
  readonly chose: string | null
  /** 正确的是哪一项。自己写的回答没有。 */
  readonly right?: string | undefined
  /** 小测里的题：第几份的第几题。每天回顾靠它对上。 */
  readonly quiz?: { readonly no: number; readonly index: number } | undefined
}
interface Try extends Slip { readonly of: string; readonly point: number; readonly ok: boolean | undefined; readonly at: string }

/** 一个知识点的编号，跨课也认得：`l3:2` 是第 3 节的第 2 个。 */
export const pointKey = (lesson: string, point: number): string => `${lesson}:${point}`

/** 这个提问问的是哪一节的第几个知识点。没写，而这一段只讲了一个，就是那一个。 */
export function aimOf(ask: AskAction, { covers = [] }: Pick<Segment, 'covers'>, lesson: string): { readonly lesson: string; readonly point: number } | undefined {
  const point = ask.point ?? (ask.of === undefined && covers.length === 1 ? covers[0] : undefined)
  return point === undefined ? undefined : { lesson: ask.of ?? lesson, point }
}
const askIn = ({ steps }: Pick<Segment, 'steps'>): AskAction | undefined => { const last = steps.at(-1)?.do; return last?.type === 'ask' ? last : undefined }

export type Boards = ReadonlyMap<string, readonly LectureView[]>


/** 带编号的批改只看那一问。旧课没有编号时，只认当时唯一待答的自写题。 */
type Linked = Segment & { readonly replyTo?: readonly string[] | undefined }
function affirmations(parts: readonly Linked[]): Set<string> {
  const live = parts.filter(s => !s.dropped).sort((a, b) => a.seq - b.seq)
  const replies = live.filter(s => s.owed && typeof s.reply === 'string').sort((a, b) => (a.repliedAfter ?? a.seq) - (b.repliedAfter ?? b.seq))
  const waiting = new Set<string>(), approved = new Set<string>()
  let next = 0
  for (const answer of live) {
    if (answer.kind !== 'answer' || answer.instant) continue
    while (next < replies.length && (replies[next]!.repliedAfter ?? replies[next]!.seq) < answer.seq) waiting.add(replies[next++]!.id)
    const ids = answer.replyTo ?? (!answer.question && !answer.circled && waiting.size === 1 ? [...waiting] : [])
    const first = answer.steps[0]?.say ?? ''
    if (ids.length === 1 && waiting.has(ids[0]!) && !answer.correction && !answer.more && !answer.question && !answer.circled &&
      explicitVerdict(first) === true && !answer.steps.some(s => explicitVerdict(s.say) === false || /[。.!！]\s*(?:但|不过|可是|but\b)/i.test(s.say))) approved.add(ids[0]!)
    for (const id of ids) waiting.delete(id)
    if (answer.more) waiting.add(answer.id)
  }
  return approved
}

function triesOf(quizzes: readonly Quiz[], boards: Boards): Try[] {
  const inQuiz = quizzes.flatMap(({ lessonId, no, questions, answers, times = [], answeredAt, createdAt }) => answers.flatMap((choice, index): Try[] => {
    const { question, options, right, point, older, ...rest } = questions[index]!
    const [of, at] = older ? [older.lesson, older.point] : [lessonId, point]
    if (at === undefined) return []
    const chose = choice === null ? null : textOf(options, choice) || null
    return [{ of, point: at, ok: chose === null ? undefined : isRight(choice, right), at: times[index] ?? answeredAt ?? createdAt, in: lessonId, on: 'quiz', question, ...pictureOf(rest), chose, right: textOf(options, right), quiz: { no, index } }]
  }))
  const onBoard = [...boards].flatMap(([lesson, tellings]) => tellings.flatMap(({ segments }) => {
    const approved = affirmations(segments)
    return segments.flatMap((segment): Try[] => {
      const ask = askIn(segment)
      if (!ask || segment.dropped || typeof segment.reply !== 'string') return []
      const at = segment.repliedAt ?? segment.createdAt
      const said = { in: lesson, question: ask.question, chose: segment.reply, at }
      if (segment.missed?.length) return [...new Set(segment.missed)].map((point): Try => ({ ...said, of: ask.of ?? lesson, point, ok: false, on: 'words' }))
      const [ok, aim] = [judged(ask, segment.reply), aimOf(ask, segment, lesson)]
      if (!aim) return []
      if (ok !== undefined) return [{ ...said, of: aim.lesson, point: aim.point, ok, on: 'board', right: rightOf(ask) }]
      if (!approved.has(segment.id) || ask.answer === NO_RIGHT || ask.options?.includes(segment.reply)) return []
      return [{ ...said, of: aim.lesson, point: aim.point, ok: true, on: 'words' }]
    })
  }))
  return [...onBoard, ...inQuiz].sort((a, b) => a.at.localeCompare(b.at))
}

export interface Mend { readonly lesson: string; readonly part: string; readonly telling?: number }
export interface PointTries {
  /** 小测里答了多少，答对多少。 */
  readonly asked: number
  readonly right: number
  readonly missed: boolean
  readonly slips: readonly Slip[]
  readonly uncertain: readonly Slip[]
  /** 本轮确实答错的次数、最近一次错后在不同新题上做对的次数。 */
  readonly recent: number
  readonly since: number
  /** 最近一次错了以后，专门答疑的回看位置和是否播放到末步。 */
  readonly mend?: Mend | undefined
  readonly mended: boolean
}

export const OFTEN = 2
const SETTLED = 2
/** 单独累计新题。原题回顾不增加这里的次数。 */
export const keepsGoingWrong = ({ slips, recent, since }: Pick<PointTries, 'slips' | 'since'> & Partial<Pick<PointTries, 'recent'>>): boolean =>
  (recent ?? slips.filter(s => s.chose !== null).length) >= OFTEN && since < SETTLED

/** 新题与专项补讲是两种证据。只认实际的补讲段，分两段的要听到最后一段。 */
function mendsOf(boards: Boards): Map<string, { at: string; mend: Mend; heard: boolean }> {
  const last = new Map<string, { at: string; mend: Mend; heard: boolean }>()
  for (const [lesson, tellings] of boards) for (const [i, { lecture, segments }] of tellings.entries()) {
    const live: Linked[] = segments.filter(s => !s.dropped && s.kind === 'answer' && !s.instant)
    const heard = (s: Segment) => !!s.heard || (lecture.cursor?.segmentId === s.id && lecture.cursor.step === s.steps.length - 1)
    for (const part of live) {
      if (!part.mends || (last.get(part.mends)?.at ?? '') > part.createdAt) continue
      const rest = part.more ? live.find(s => s.seq > part.seq && (s.replyTo?.includes(part.id) ?? (!s.question && !s.circled))) : undefined
      const complete = heard(part) && (!part.more || !!rest && !rest.more && heard(rest))
      const mend = { lesson, part: part.id, ...(i + 1 < tellings.length ? { telling: i + 1 } : {}) }
      last.set(part.mends, { at: part.createdAt, mend, heard: complete })
    }
  }
  return last
}

/** 每个知识点的来历。保留历史，连续做对两道新题后开启下一轮。 */
export function pointTries(lessons: readonly PlanLesson[], quizzes: readonly Quiz[], boards: Boards): ReadonlyMap<string, PointTries> {
  const by = new Map<string, Try[]>()
  for (const one of triesOf(quizzes, boards)) {
    const key = pointKey(one.of, one.point)
    if (!by.has(key)) by.set(key, [])
    by.get(key)!.push(one)
  }
  const mends = mendsOf(boards)
  return new Map(lessons.flatMap(({ id, points }) => points.flatMap((_, i): [string, PointTries][] => {
    const key = pointKey(id, i + 1)
    const mine = by.get(key)
    if (!mine) return []
    const slips: Slip[] = [], uncertain: Slip[] = []
    const seen = new Set<string>()
    let since = 0, recent = 0, missed = false, last = ''
    for (const { ok, of: _of, point: _point, at, ...slip } of mine) {
      const question = slip.question.trim().replace(/\s+/g, ' ') + pictureLine(slip)
      if (ok === undefined) uncertain.push(slip)
      else if (!ok) {
        slips.push(slip)
        recent++
        missed = true
        since = 0
        last = at
      } else {
        missed = false
        if (last && !seen.has(question)) since++
        if (since >= SETTLED) recent = 0
      }
      seen.add(question)
    }
    const quizzed = mine.filter(({ on }) => on === 'quiz')
    const mend = mends.get(key)
    const after = last && mend && mend.at >= last ? mend : undefined
    return [[key, {
      asked: quizzed.length, right: quizzed.filter(({ ok }) => ok).length, missed, slips, uncertain, since, recent,
      mended: after?.heard ?? false, ...(after ? { mend: after.mend } : {}),
    }]]
  })))
}

const quoted = (text: string, most = 160): string => JSON.stringify(text.length > most ? `${text.slice(0, most)}…` : text)
/** 一次错，写给导师看。 */
export const slipLine = ({ in: lesson, on, question, chose, right, ...rest }: Slip): string =>
  `${lesson} ${on === 'quiz' ? 'quiz' : on === 'board' ? 'on the board' : 'in their own words'}: ${quoted(question)}${hasPicture(rest) ? ` [${pictureLine(rest)}]` : ''} (${on === 'words' ? 'wrote' : 'chose'} ${chose === null ? '"not sure"' : quoted(chose)}${right === undefined ? '' : `; right: ${quoted(right)}`})`
