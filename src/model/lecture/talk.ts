/**
 * 讲法的检查：话是不是说给一个没学过的大人听的，新词是不是先用过才说出名字，学习者是不是一直光听着。
 *
 * 画不画得出来归 `check.ts` 管，这里只管讲得好不好。能由程序看出来的才查，看不出来的写在讲课协议里，不在这里装懂。
 * 错误信息写给模型看，每段最多为它重写一次：再写还不行就照讲，不能为了讲究把学习者晾着。
 */
import { MISSES, missesQuestion } from '../options.js'
import { affirmed, NO_RIGHT } from './ask.js'
import { binding } from './chalk/state.js'
import type { Issue } from './check.js'
import type { LessonCard, LessonSheet, Segment, SegmentKind, Step } from './types.js'
import { wrongWork } from './worked.js'

export interface TalkInput {
  readonly kind: SegmentKind
  readonly title: string
  readonly steps: readonly Step[]
  readonly wonder?: readonly string[] | undefined
  readonly last?: boolean | undefined
  readonly card?: LessonCard | undefined
  /** 首次独立提问被标成了插话，原图与全部内容照常核验，只允许延后交备课卡。 */
  readonly deferCard?: boolean
  readonly notes?: LessonSheet | undefined
  /** 讲法（`TeachWay`，或者学习者自己写的话）。没说就当简单上手。 */
  readonly way?: string | undefined
  /** 学法（`LearnWay`，或者学习者自己写的话）。 */
  readonly learn?: string | undefined
  /** 这一节课的名字。写在白板顶上，学习者已经看见了。 */
  readonly topic?: string | undefined
  /** 开课时学习者自己问的那句话。里面有的词，不算新词。 */
  readonly asked?: string | undefined
  /** 用中文讲的课，关键词都要带英文。 */
  readonly zh?: boolean | undefined
  /** 排课时说好这一节要讲的几个知识点。不在一门课里就没有。 */
  readonly points?: readonly string[] | undefined
  /** 这一段标了讲到第几个知识点，从 1 数起。 */
  readonly covers?: readonly number[] | undefined
  /** 这一节之前已经写好的几段。 */
  readonly before: readonly Segment[]
}

/** 编号、种类这些字不是说给人听的。 */
const NOT_WORDS = new Set(['type', 'id', 'model', 'key', 'target', 'name', 'of', 'from', 'to', 'pick', 'tone', 'look', 'is', 'thing', 'node', 'fn', 'style', 'by', 'about', 'on', 'side', 'book', 'q', 'snippet', 'focus', 'formula', 'wiring'])
const wordsIn = (value: unknown): string[] => (typeof value === 'string' ? [value] : Array.isArray(value) ? value.flatMap(wordsIn)
  : typeof value === 'object' && value !== null ? Object.entries(value).flatMap(([key, inner]) => (NOT_WORDS.has(key) ? [] : wordsIn(inner))) : [])
function boardWords(a: Step['do']): string[] {
  if (a?.type !== 'chalk' && a?.type !== 'revise') return wordsIn(a)
  // 现场图里还存着种类、对象引用和算法选项。只取写给学生看的字，改图也一样。
  const parts = a.type === 'chalk' ? a.parts : [...(a.add ?? []), ...(a.set ?? [])]
  const labels = parts.flatMap(p => [p.title, p.label, p.xLabel, p.yLabel, p.text, p.unit, p.measure, p.symbol, p.value,
    p.kind === 'sweep' ? undefined : p.name]).filter(v => typeof v === 'string' && !binding(v))
  return wordsIn([a.title, a.type === 'chalk' ? a.guess : undefined, a.vars, labels])
}
const textOf = ({ say, do: action }: Step): string => [say, ...boardWords(action)].join('\n').replace(/\*\*/g, '')

/** 这段字里有没有说到这个词。英文按整个词认；单个汉字太容易撞上别的词，不认。 */
export function mentions(text: string, word: string): boolean {
  const plain = word.trim().toLowerCase()
  if (/^[\x20-\x7e]+$/.test(plain)) return plain.length > 1 && new RegExp(`(?<![a-z0-9])${plain.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![a-z0-9])`).test(text.toLowerCase())
  return plain.length > 1 && text.toLowerCase().includes(plain)
}

/** 这一节的备课卡。被作废的那段带来的也算，除非后来又交了新的。 */
export const cardOf = (segments: readonly Segment[]): LessonCard | undefined =>
  (segments.findLast(({ card, dropped }) => card && !dropped) ?? segments.findLast(({ card }) => card))?.card
/** 备课卡上的新词，哪几个还没说出口。 */
export function unsaid(card: LessonCard, segments: readonly Segment[]): string[] {
  const said = segments.filter(({ dropped }) => !dropped).flatMap(({ title, steps }) => [title, ...steps.map(textOf)]).join('\n')
  return card.words.flatMap(({ word }) => (mentions(said, word) ? [] : [word]))
}

const PHRASES: readonly (readonly [RegExp, string])[] = [
  [/显然(?!没|不想|不打算|想|打算|以为|希望)|众所周知|不难看出|不难发现|毋庸置疑|可以证明|规定如此|就是这么规定的|\b(?:obviously|trivially|needless to say|as we all know|it can be (?:shown|proved|proven))\b/i, 'skips the reason. Say why, in words a newcomer would accept'],
  // 英文夸人的话单独成一句才算：牛排的 well done 是全熟
  [/小朋友|小可爱|真棒|太棒了|真聪明|你真厉害|(?:^|[.!?。！？]\s*)(?:great job|good job|well done)(?=\s*[,.!，。！])|\b(?:good boy|good girl|kiddo|boys and girls|you(?:'|’)re so smart)\b/i, 'sounds like talking to a child. The learner is an adult: say what they noticed instead of praising'],
  [/(?:已经|完全|彻底)(?:学会|掌握)了|\byou(?: have|(?:'|’)ve)(?: now)? mastered\b/i, 'claims more than you know. You only know what they answered'],
]
const OPENERS = /^(?:(?:大家好|同学们|欢迎来)|(?:今天|今天起|从今天起|这节课|这一节|本节课?|这堂课|接下来)[^。！？]{0,10}(?:学|讲|介绍|认识|了解|看看)|(?:hello|hi|welcome)\b|(?:today|in this lesson|in this part),? (?:we|you|i)\b|let(?:'|’)s (?:learn|talk about|look at)\b)/i

/** 第一段里，从第几步起可以说出新词的名字。 */
const NAME_FROM = 5
/** 问的是一件具体的事（「lw 取出来的数为什么……」），里面的词他自己在用；只报了个名字（「极限」），多半正是不懂它。 */
const ASKED = 12
const PICTURES: ReadonlySet<string> = new Set(['physics', 'chalk', 'circuit', 'schematic', 'diagram', 'scene', 'plane', 'plot', 'molecule', 'ray', 'picture'])
/** 图上已经有了的东西，名字可以早点说：先看见，再叫名字。 */
const located = (steps: readonly Step[], at: number): boolean =>
  steps.slice(0, at - 1).some((step) => [step.beside, step.do].some((action) => action !== undefined && PICTURES.has(action.type)))
type Part = Pick<Segment, 'steps'>
const active = ({ steps }: Part): boolean => steps.some(({ do: action }) => action?.type === 'ask' || (action !== undefined && 'guess' in action && action.guess !== undefined))
/** 这一段结尾请他用自己的话讲。 */
const retells = ({ steps }: Part): boolean => { const end = steps.at(-1)?.do; return end?.type === 'ask' && !end.options }

/** `step: 0` 说的是整段。 */
export function checkTalk({ deferCard, kind, title, steps, wonder = [], last = false, card: sent, notes, way, learn, topic = '', asked = '', zh = false, points = [], covers = [], before }: TalkInput): Issue[] {
  const issues: Issue[] = []
  const tell = (step: number, message: string): void => { issues.push({ step, message }) }
  const shown = steps.map(textOf)
  for (const [pattern, why] of PHRASES) {
    shown.forEach((text, i) => { const found = pattern.exec(text); if (found) tell(i + 1, `"${found[0]}" ${why}`) })
  }
  issues.push(...wrongWork(steps))
  steps.forEach(({ do: action }, i) => { if (action?.type === 'ask' && action.options && missesQuestion(action.question, action.options)) tell(i + 1, MISSES) })
  if (kind === 'answer') return issues

  const lessons = before.filter((segment) => segment.kind === 'lesson' && !segment.dropped)
  const first = lessons.length === 0
  const card = sent ?? cardOf(before)
  // 直接上手、按书上的来，名字可以一开口就说
  const walks = way !== 'direct' && way !== 'book'
  // 背单词的课，词本身就是要学的；讲历史的课，人名国名一开口就得说。这两种不用先用过再说名字
  const pronunciation = /读第?几声|读音|怎么念|读.{1,15}还是|(?:单词|字母|名字|这个词|英语|术语).{0,8}发音|怎么发音|\bpronounce|pronunciation/i.test(topic)
  const later = !pronunciation && walks && card?.kind !== 'keep' && card?.kind !== 'past'

  if (first && !card && !deferCard) tell(0, 'the first part of a lesson needs "card": what the learner wants to get done, where the old way gets stuck, why the new thing works, the new words, and the last question. Work it out first, then write the part from it')
  // 说中文的术语都带着英文，少一个也不行；本来就说英文的（token）不用配翻译。一次说完，免得一个一个退
  const named = (list: readonly { word: string; en?: string | undefined }[] | undefined, where: string): void => {
    const lost = zh ? (list ?? []).filter(({ word, en }) => !en && /[\u3400-\u9fff]/.test(word)).map(({ word }) => `"${word}"`) : []
    if (lost.length > 0) tell(0, `${where} need the English name in "en" (or, when people say the term in English, that English as the \`word\` itself): ${lost.join(', ')}`)
  }
  named(sent?.words, 'the words on the card')
  named(steps.flatMap(({ do: action }) => (action?.type === 'term' ? [action] : [])), '"term" cards')
  if (last && !notes) tell(0, 'the last part of a lesson needs "notes": the key terms of the whole lesson with their exact definitions, what was learned, and what is easily got wrong. The learner keeps them')
  named(notes?.words, 'the words in "notes"')
  if (last) {
    // 学习者下课后要从知识点跳回讲它的那一段。没标的，他就不知道去哪找
    const taught = new Set([...covers, ...lessons.flatMap(({ covers: own = [] }) => own)])
    const left = points.flatMap((point, i) => (taught.has(i + 1) ? [] : [`${i + 1}) ${point}`]))
    if (left.length > 0) tell(0, `the lesson would end with points no part covers: ${left.join('; ')}. Teach them here, or in one more part before the last one, and give their numbers in "covers". If an earlier part already taught one, only add its number here, without going over it again; never add the number of something no part explains`)
  }
  if (first && wonder.length === 0) tell(0, 'the first part needs "wonder": 2 or 3 short questions a newcomer would have right now, in the learner\'s own words; one of them asks what this is good for')
  if (first && OPENERS.test(steps[0]!.say.trim())) tell(1, `do not announce the lesson. ${walks ? 'Open with the situation itself: what is going on and what has to be done' : 'Lead up to it: say what one wants to settle here, and why what they have so far does not settle it'}`)

  if (card) {
    const fresh = unsaid(card, before)
    // Only one reply will ever be heard. A word in unseen branches is
    // neither an early introduction nor another word the learner just saw.
    const exposed=steps.map((s,i)=>s.do?.type==='ask'?[s.say,s.do.question,...(s.do.options??[])].join('\n'):shown[i]!)
    if (first && later) {
      // 一段走得完几步的短课，名字可以在这一段的后半说
      // 课名里就有的、他自己问的时候就说了的，不用藏着
      for (const word of fresh.filter((one) => !mentions(topic, one) && !(asked.length - one.length >= ASKED && mentions(asked, one)))) {
        const why = `"${word}" is a new word, and the learner has not used the thing it names yet`
        if ([title, ...wonder].some((text) => mentions(text, word))) tell(0, `${why}. Keep it out of the title and "wonder" of the first part`)
        const at = exposed.findIndex((text) => mentions(text, word)) + 1
        if (at > 0 && at < NAME_FROM && !located(steps, at)) tell(at, `${why}. Say it in plain words here, and give the name later, after they have used it`)
      }
    }
    const most = walks ? 3 : 5
    const now = fresh.filter((word) => [title, ...exposed].some((text) => mentions(text, word)))
    if (now.length > most) tell(0, `${now.length} new words in one part (${now.map((word) => `"${word}"`).join(', ')}); at most ${most}. Move some to a later part or say them in plain words`)
  }

  if (last && card?.kind === 'keep') {
    // 见一次记不住，得隔一段再让他想一遍
    const parts = [...lessons.map(({ title: name, steps: own }) => [name, ...own.map(textOf)].join('\n')), [title, ...shown].join('\n')]
    const once = card.words.filter(({ word }) => parts.filter((text) => mentions(text, word)).length < 2).map(({ word }) => `"${word}"`)
    if (once.length > 0) tell(0, `the learner has met ${once.join(', ')} in one part only, and nothing stays after one look. Before the lesson ends bring each back in a new sentence with a gap, and fill the gap one step later. If an item is new in this part, do not close the lesson yet: send this without "last" and bring it back in the next part`)
  }
  const now = { steps: [...steps] }
  const everActive = [...lessons, now].some(active)
  if (last && card?.kind === 'solve' && !everActive) tell(0, 'this lesson is about solving a type of problem, and the learner has not had one to solve. Make this part a problem of their own that ends in an "ask", and close the lesson in the part after it')

  // 定义摆在头一个，后面的例子还没来，没学过的人只能硬背。背单词和讲历史的课，词和人名本来就先说
  if (first && card?.kind !== 'keep' && card?.kind !== 'past') {
    const at = steps.findIndex(({ do: action }) => action !== undefined)
    if (!pronunciation && steps[at]?.do?.type === 'term') tell(at + 1, 'a definition is the first thing on the board, before anything it could be the definition of. Do one short real case first, then name it')
  }
  // 数表被原地改掉，算式又没写出来，回头就看不出是怎么变的
  const tables = new Map([...lessons.flatMap(({ steps: own }) => own), ...steps].flatMap(({ do: action }) => (action?.type === 'table' ? [[action.id, action] as const] : [])))
  const worked = steps.some(({ do: action }) => action?.type === 'derive' || action?.type === 'write')
  const wiped = steps.findIndex(({ do: action }) => {
    if (action?.type !== 'fill') return false
    const table = tables.get(action.target)
    if (table?.style !== 'matrix' && table?.style !== 'augmented') return false
    return action.values.some((value, i) => { const old = table.rows[action.row - 1]?.[(action.col ?? 1) - 1 + i]; return old !== undefined && /\d/.test(old) && old !== value })
  })
  if (wiped >= 0 && !worked) tell(wiped + 1, 'this writes over numbers that stood there, and how they changed is nowhere on the board. Put the arithmetic up first with "derive" or a note: the old row, what is done to it, the new row')

  const keys = steps.flatMap(({ do: action }, i) => (action?.type === 'write' && action.style === 'key' ? [i + 1] : []))
  if (keys.length > 1) tell(keys[1]!, 'one "key" card in a part is enough; write this one as a plain note')
  const beforeKey=steps.slice(0,(keys[0]??1)-1)
  const shownWork=beforeKey.some(s=>s.do?.type==='chalk')&&
    beforeKey.some(s=>s.do?.type==='derive'&&s.do.lines.length>0&&s.beside?.type==='revise')
  if (first && walks && !last && keys.length > 0 && !shownWork) tell(keys[0]!, 'a "key" card closes a line of thought, and nothing has been worked out yet. Write a plain note, and keep the card for a later part')

  const ask = steps.at(-1)?.do
  if (ask?.type === 'ask' && ask.options && !ask.replies) tell(steps.length, 'an "ask" with options needs "replies": for each option, in the same order, what you say to somebody who chose it, plus one for a learner who skips. The program says it at once, so nobody has to wait')
  // 没有这一栏，程序就不知道该打勾还是打叉，也记不下来他错在哪
  if (ask?.type === 'ask' && ask.options) {
    const said = affirmed(ask)
    if (ask.answer === undefined && said === undefined) tell(steps.length, `an "ask" with options needs "answer": the right option, copied exactly, or "${NO_RIGHT}" when no option is right or wrong. The program marks what they choose with it`)
    else if (ask.answer !== undefined && ask.answer !== NO_RIGHT && !ask.options.includes(ask.answer)) tell(steps.length, `"answer" is ${JSON.stringify(ask.answer)}, which is none of the options. Copy the right one exactly`)
    else if (ask.answer !== undefined && said !== undefined && said !== ask.answer) tell(steps.length, `"answer" says ${JSON.stringify(ask.answer)} is right, but the reply to ${JSON.stringify(said)} says that one is. Work the question out again and make them agree`)
  }
  // 哪种学法都有讲、有问、有练。哪里值得问，程序看不出来，写在协议里；这里只兜底，防一直光听。
  // 选了先自己试、自己讲一遍的，连着两段都没轮到，就不是他选的那种学法了
  const since = (was: (part: Part) => boolean): number => lessons.length - 1 - lessons.findLastIndex(was)
  const quiet = since(active)
  if (!last && quiet >= (learn === 'try' ? 2 : 4) && !active(now)) tell(steps.length, `the learner has only been listening for the last ${quiet} parts. Find the place in this part where people usually go wrong, or the step they can do by now, and give it to them: a "guess" on a picture, or an "ask" as the final step`)
  else if (!last && learn === 'tell' && since(retells) >= 2 && !retells(now)) tell(steps.length, `this learner wants to explain things back, and has had no chance to for the last ${since(retells)} parts. End this part with an open "ask" (no options) that has them say the idea of these parts in their own words`)
  if (last && lessons.length > 1 && card?.kind !== 'solve' && !everActive) tell(0, 'the lesson would end without the learner having answered or done anything. Give them the key step, or a choice where people really go wrong, as an "ask" at the end of this part; or send that part first, without "last", and close the lesson after it')
  return issues
}
