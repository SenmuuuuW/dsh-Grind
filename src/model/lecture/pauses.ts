/**
 * 停下来的地方：学习者先猜时猜偏了的图，圈着问过、举手问过的话，自己讲的时候没讲清的几处。照白板的记录整理，不用学习者另外记。
 * 只摆事实：在哪、是什么、当时怎么说的。不打分，也不替他说懂没懂。
 */
import { judged, rightOf } from './ask.js'
import { inviteOf, nailed, verdictText } from './guess.js'
import type { GuessAction } from './guess.js'
import { gapsOf, lastHeard } from './retell.js'
import { stepKey } from './types.js'
import type { LectureView, Locale } from './types.js'

/** `pick`：课上的选择题选错了；`wrote`：自己写的答案，导师看了说有错；`told`：自己讲的时候没讲对、没讲清的几个字；`left`：自己讲的时候漏掉的一点。 */
export type PauseKind = 'guess' | 'pick' | 'wrote' | 'circle' | 'ask' | 'told' | 'left'
export interface Pause {
  /** 小测里靠它对上是哪一处：猜偏的是那一步的位置，问过的是回答它的那一段。 */
  readonly id: string
  readonly kind: PauseKind
  /** 在白板的哪一步（`段 id:第几步`）。回答还没播过，就还不知道接在哪。 */
  readonly at?: string | undefined
  /** 图的名字、圈住的东西、问的那句话，或者自己讲的那几个字。 */
  readonly what: string
  /** 猜偏的：差在哪。选错的：选了什么、正确的是什么。写错的：导师说错在哪。圈着问的：问的那句话。自己讲的：导师说其实是怎样。 */
  readonly said: string
  /** 停下来时正讲到的那一段的标题。「刚才这里」指的就是它。 */
  readonly during?: string | undefined
  /** 导师在哪一段回答的。 */
  readonly answer?: { readonly id: string; readonly title: string } | undefined
}

const pickedText = (chose: string, right: string, locale: Locale): string => (locale === 'zh' ? `选了 ${chose}，正确的是 ${right}` : `Chose ${chose}; the right one is ${right}`)

export function pausesOf({ lecture, segments }: LectureView): Pause[] {
  const byId = new Map(segments.map((segment) => [segment.id, segment]))
  /** 在课上排第几。回答排在它接着的那一步后面。 */
  const placeOf = (key: string | undefined, hop = 0): number => {
    const [id = '', step] = key?.split(':') ?? []
    const segment = byId.get(id)
    if (!segment || hop > segments.length) return Number.MAX_SAFE_INTEGER
    return segment.kind === 'lesson' ? segment.seq * 1000 + Number(step) * 2 : placeOf(segment.anchor, hop + 1) + 1
  }
  const found = new Map<string, Pause & { readonly place: number }>()
  const answerTo = (id: string): Pause['answer'] => { const one = segments.findLast(({ replyTo, dropped }) => !dropped && replyTo?.includes(id)); return one && { id: one.id, title: one.title } }
  for (const { id, title, steps, guesses = {}, reply, missed, kind, dropped, correction, circled, question, anchor } of segments) {
    if (dropped) continue
    steps.forEach(({ do: action }, step) => {
      const guess = inviteOf(action) === undefined ? undefined : guesses[(action as GuessAction).id]
      if (!guess || nailed(action as GuessAction, guess)) return
      const at = stepKey(id, step)
      found.set(at, { id: at, kind: 'guess', at, during: title, what: (action && 'label' in action && action.label) || title, said: verdictText(action as GuessAction, guess, lecture.locale), place: placeOf(at) })
    })
    const ask = steps.at(-1)?.do
    if (ask?.type === 'ask' && judged(ask, reply) === false) {
      const at = stepKey(id, steps.length - 1)
      found.set(at, { id: at, kind: 'pick', at, during: title, what: ask.question, said: pickedText(reply!, rightOf(ask)!, lecture.locale), place: placeOf(at) })
    }
    if (ask?.type === 'ask' && missed?.length && typeof reply === 'string' && judged(ask, reply) === undefined) {
      const [at, answer] = [stepKey(id, steps.length - 1), answerTo(id)]
      found.set(at, { id: at, kind: 'wrote', at, during: title, what: ask.question, said: answer?.title ?? '', answer, place: placeOf(at) })
    }
    // 是导师讲错了，不算学习者没懂
    if (kind !== 'answer' || correction || (!circled && !question)) continue
    const place = placeOf(anchor)
    const answer = { id, title }
    const during = byId.get((circled?.at ?? anchor)?.split(':')[0] ?? '')?.title
    if (!circled) { found.set(id, { id, kind: 'ask', at: anchor, during, what: question!, said: '', answer, place }); continue }
    // 同一处问了好几次，算一处，记最近那一次问的
    const key = `${circled.at}|${circled.words}`
    const before = found.get(key)
    found.set(key, { id: before?.id ?? id, kind: 'circle', at: circled.at, during, what: circled.words, said: question ?? '', answer, place: before?.place ?? place })
  }
  // 只看最近讲的那一遍：后来讲清了的，就不再算
  for (const { id, heard, what, note, shown } of (lastHeard(lecture) ? gapsOf(lastHeard(lecture)!) : [])) {
    found.set(id, { id, kind: heard === 'missed' ? 'left' : 'told', at: shown?.at, during: byId.get(shown?.at.split(':')[0] ?? '')?.title, what, said: note, place: placeOf(shown?.at) })
  }
  return [...found.values()].sort((a, b) => a.place - b.place).map(({ place: _, ...pause }) => pause)
}
