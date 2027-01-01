/**
 * 小抄：一门课里听过的重点收成一页。
 *
 * - 最前面是课后笔记：术语对着定义，中英文都有，再是学了什么、哪里容易错。规则在 `../lecture/sheet.ts`。
 * - 只收白板上真讲过的：贴成便签的、推出来的式子、对照表；一段里这些都没有，就收那段的第一条板书。
 * - 停下来过的地方（猜偏的图、圈着或举手问过的、自己讲时没讲清的）和小测答错过的题也放进来。没听到的不提前露出来。
 * - 学习者自己讲过一遍的，他的原话也收着：考前先看自己是怎么说明白的。
 * - 导师更正时划掉的不收，收更正里写的那一份。
 */
import { hasPicture, pictureOf, pictureWords } from './figure.js'
import type { Pictured } from './figure.js'
import { dollared } from '../lecture/loose.js'
import { sheetMarkdown, sheetOf } from '../lecture/sheet.js'
import { lastHeard, needsReview, piecesOf } from '../lecture/retell.js'
import { pointsByPlace } from '../options.js'
import type { Piece } from '../lecture/retell.js'
import type { LectureView, LessonSheet, NoteStyle, Segment } from '../lecture/types.js'
import type { FirstStep } from './gauge.js'
import { isRight, textOf } from './picks.js'
import type { CourseView, LessonView, PauseView } from './types.js'

export interface Slip {
  readonly kind: NoteStyle | 'plain' | 'derive' | 'table'
  /** 和白板同一种写法：`**重点**`、`$公式$`、`- 列表`。 */
  readonly text: string
  readonly rows?: readonly (readonly string[])[]
  /** 出自白板的哪一段，点一下能回去听。 */
  readonly part: string
}
/** `options`：解析里拿 A、B、C 指选项时才带上，照出题时的顺序。 */
export interface MissedQuestion extends Pictured { readonly question: string; readonly answer: string; readonly why: string; readonly astray?: boolean; readonly options?: readonly string[] }
export interface LessonNotes {
  readonly id: string
  readonly no: number
  /** 记的是以前讲的第几遍。就是现在这一遍时不写。 */
  readonly heardIn?: number
  readonly title: string
  readonly en?: string
  readonly unit?: string
  readonly sheet?: LessonSheet
  readonly slips: readonly Slip[]
  /** 最近一次自己讲的，一句句切成「讲对的」和「没讲对的」。 */
  readonly own?: readonly (readonly Piece[])[]
  readonly pauses: readonly PauseView[]
  readonly missed: readonly MissedQuestion[]
}

const PER_LESSON = 14

function slipsOf({ id, steps }: Segment, crossed: ReadonlySet<string>): Slip[] {
  const all = steps.flatMap(({ do: action }): Slip[] => {
    if (action && 'id' in action && crossed.has(action.id)) return []
    if (action?.type === 'write') return [{ kind: action.style ?? 'plain', text: action.text, part: id }]
    if (action?.type === 'derive') return [{ kind: 'derive', text: action.lines.map(({ tex, why }) => `$${tex}$${why ? `  ${why}` : ''}`).join('\n'), part: id }]
    if (action?.type === 'table' && (action.style ?? 'table') === 'table') return [{ kind: 'table', text: action.label ?? '', rows: action.rows, part: id }]
    if (action?.type === 'brace') return [{ kind: 'table', text: '', rows: [[action.title, ''], ...action.items.map(({ label, note }) => [label, note ?? ''])], part: id }]
    if (action?.type === 'versus') return [{ kind: 'table', text: '', rows: [[action.left.title, action.right.title], ...Array.from({ length: Math.max(action.left.points.length, action.right.points.length) }, (_, i) => [action.left.points[i] ?? '', action.right.points[i] ?? ''])], part: id }]
    return []
  })
  const chosen = all.filter(({ kind }) => kind !== 'plain')
  return chosen.length > 0 ? chosen : all.slice(0, 1)
}

/** 听到过的段落。插进来的回答是学习者自己问出来的，也算。 */
function heardParts({ taught }: LessonView, { lecture, segments }: LectureView): Segment[] {
  const at = segments.find(({ id }) => id === lecture.cursor?.segmentId)
  const reached = Math.max(lecture.heardTo ?? 0, at?.kind === 'lesson' ? at.seq : 0)
  const shown = new Set(segments.filter(({ kind, dropped, seq }) => kind === 'lesson' && !dropped && (taught || seq <= reached)).map(({ id }) => id))
  return segments.filter(({ id, kind, anchor }) => shown.has(id) || (kind === 'answer' && anchor !== undefined && shown.has(anchor.split(':')[0] ?? '')))
}

function missedOf({ quiz }: LessonView): MissedQuestion[] {
  return (quiz?.items ?? []).flatMap(({ question, options, chosen, right, why, astray, ...rest }) =>
    (right === undefined || isRight(chosen, right) ? [] : [{ question, ...pictureOf(rest), answer: textOf(options, right), why: why ?? '', ...(astray ? { astray } : pointsByPlace(why ?? '', options.length) ? { options } : {}) }]))
}

export function notesOf(view: CourseView, lectureOf: (lessonId: string) => LectureView | undefined): LessonNotes[] {
  return view.lessons.flatMap((lesson, i) => {
    const lecture = lectureOf(lesson.id)
    const parts = lecture ? heardParts(lesson, lecture) : []
    const crossed = new Set(parts.flatMap(({ steps }) => steps.flatMap(({ do: action }) => (action?.type === 'cross' ? [action.target] : []))))
    const slips = parts.flatMap((part) => slipsOf(part, crossed)).slice(0, PER_LESSON)
    const sheet = parts.length > 0 ? sheetOf(parts, lesson.taught ? lesson.points : []) : undefined
    const missed = missedOf(lesson)
    const { pauses } = lesson
    const told = lecture && lastHeard(lecture.lecture)
    const own = told?.lines.map(({ text }, line) => piecesOf(text, told.back.marks.filter((mark) => mark.line === line + 1)))
    if (slips.length + pauses.length + missed.length === 0 && !own && !sheet) return []
    return [{ id: lesson.id, no: i + 1, ...(lesson.heardIn ? { heardIn: lesson.heardIn } : {}), title: lesson.title, ...(lesson.en ? { en: lesson.en } : {}), ...(lesson.unit ? { unit: lesson.unit } : {}), ...(sheet ? { sheet } : {}), slips, ...(own ? { own } : {}), pauses, missed }]
  })
}

const LABELS = {
  zh: {
    page: '考前这一页', step: '第一步：', mixed: '当时选成了：', notGone: '（没过，只看第一步）',
    key: '记住', example: '举例', careful: '容易错', plain: '', term: '术语', def: '定义', learned: '学了什么', slipsCareful: '容易弄错的地方', derive: '推导', table: '', missed: '小测答错过', answer: '答案：', astray: '（解析里的 A、B、C 是出题时的选项顺序）', paused: '停下来的地方', own: '我自己是这么讲的', pending: '（未核对完整）',
    told: (what: string, said: string) => `自己讲的时候说「${what}」，没讲清${said && `：${said}`}`, left: (what: string, said: string) => `自己讲的时候漏了「${what}」${said && `：${said}`}`,
    guess: (what: string, said: string) => `先猜「${what}」，猜偏了：${said}`, pick: (what: string, said: string) => `「${what}」${said}`, wrote: (what: string, said: string) => `「${what}」自己写的时候写错了${said && `：${said}`}`, circle: (what: string, said: string) => `圈着问过${what}${said && `：${said}`}`, ask: (what: string, during: string) => `${during && `讲到「${during}」时`}问过：${what}`, taught: (title: string) => `导师讲了：${title}`,
    lesson: (no: number, title: string) => `第 ${no} 节 ${title}`, from: (date: string) => `从白板和小测里整理，${date}`,
  },
  en: {
    page: 'The page before the exam', step: 'First step: ', mixed: 'You had chosen: ', notGone: ' (not gone over, first step only)',
    key: 'Remember', example: 'Example', careful: 'Watch out', plain: '', term: 'Term', def: 'Definition', learned: 'What it covered', slipsCareful: 'Easy to get wrong', derive: 'Working', table: '', missed: 'Missed in a quiz', answer: 'Answer: ', astray: ' (A, B, C in this explanation follow the order the question was written in)', paused: 'Where you paused', own: 'How I explained it', pending: ' (not reviewed in full)',
    told: (what: string, said: string) => `Said “${what}”, which was not clear${said && `: ${said}`}`, left: (what: string, said: string) => `Left out “${what}”${said && `: ${said}`}`,
    guess: (what: string, said: string) => `Guessed “${what}” and was off: ${said}`, pick: (what: string, said: string) => `“${what}” ${said}`, wrote: (what: string, said: string) => `“${what}” went wrong when you wrote it out${said && `: ${said}`}`, circle: (what: string, said: string) => `Circled ${what}${said && `: ${said}`}`, ask: (what: string, during: string) => `Asked${during && ` during “${during}”`}: ${what}`, taught: (title: string) => `The tutor explained: ${title}`,
    lesson: (no: number, title: string) => `Lesson ${no}: ${title}`, from: (date: string) => `Collected from the board and quizzes, ${date}`,
  },
} as const
const cell = (text: string): string => text.replace(/\|/g, '\\|').replace(/\s*\n\s*/g, ' ')

const AS_IS = new Set(['id', 'part', 'kind', 'tex', 'circuit', 'lab', 'figure'])
/** 没写 $ 的式子补上，别的软件打开时才排得出来。图的数据和本来就是公式的不动。 */
const typeset = <T>(value: T): T => (typeof value === 'string' ? dollared(value)
  : Array.isArray(value) ? value.map(typeset)
    : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, one]) => [key, AS_IS.has(key) ? one : typeset(one)])) : value) as T

/** 存成文件用的 Markdown。 */
export function notesMarkdown(topic: string, written: readonly LessonNotes[], locale: 'zh' | 'en', date: string, first: readonly FirstStep[] = []): string {
  const copy = LABELS[locale]
  const [notes, steps] = [typeset(written), typeset(first)]
  const out = [`# ${dollared(topic)}`, copy.from(date)]
  if (steps.length > 0) out.push(`## ${copy.page}`, steps.map(({ name, question, step, why, mixed, later }) => `- **${name}**${later ? copy.notGone : ''}\n  - ${question.replace(/\s*\n\s*/g, ' ')}\n  - ${copy.step}${step}\n  - ${why}${mixed === undefined ? '' : `\n  - ${copy.mixed}${mixed}`}`).join('\n'))
  let unit: string | undefined
  for (const lesson of notes) {
    if (lesson.unit && lesson.unit !== unit) out.push(`## ${lesson.unit}`)
    unit = lesson.unit
    out.push(`### ${copy.lesson(lesson.no, lesson.title)}${lesson.en ? ` ${lesson.en}` : ''}`)
    if (lesson.sheet) out.push(...sheetMarkdown(lesson.sheet, { word: copy.term, def: copy.def, learned: copy.learned, careful: copy.slipsCareful }))
    for (const { kind, text, rows } of lesson.slips) {
      const label = copy[kind]
      if (label || text) out.push([label && `**${label}**`, text].filter(Boolean).join('\n\n'))
      const [head, ...body] = rows ?? []
      if (head) out.push([head, head.map(() => '---'), ...body].map((row) => `| ${row.map(cell).join(' | ')} |`).join('\n'))
    }
    if (lesson.own) out.push(`**${copy.own}**`, lesson.own.map((pieces) => `- ${pieces.map(({ text, mark }) => (mark?.heard === 'wrong' ? `~~${text}~~` : text)).join('')}${needsReview(pieces) ? copy.pending : ''}`).join('\n'))
    if (lesson.pauses.length > 0) out.push(`**${copy.paused}**`, ...lesson.pauses.map(({ kind, what, said, during = '', answer }) => `- ${copy[kind](what, kind === 'ask' ? during : said)}${answer ? `\n  - ${copy.taught(answer.title)}` : ''}`))
    if (lesson.missed.length > 0) out.push(`**${copy.missed}**`, ...lesson.missed.map(({ question, answer, why, astray, options, ...rest }) => `- ${question}${hasPicture(rest) ? `\n  - ${pictureWords(rest, locale === 'zh')}` : ''}\n  - ${copy.answer}${answer}\n  - ${why}${astray ? copy.astray : ''}${options ? `\n  - ${options.map((option, i) => `${String.fromCharCode(65 + i)}. ${option}`).join('；')}` : ''}`))
  }
  return `${out.join('\n\n')}\n`
}
