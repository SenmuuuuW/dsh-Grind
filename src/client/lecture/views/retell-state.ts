/** 「换你来讲」走到哪了：正在讲、等导师听、看导师标的。讲到一半收起来，讲过的几段还在。 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { joined } from '../../../model/lecture/cut.js'
import { gapsOf, lastHeard, openRetell, TELL_LENGTH, TELL_LINES } from '../../../model/lecture/retell.js'
import type { Gap, HeardRetell } from '../../../model/lecture/retell.js'
import { aloudOf, shownOf } from '../../../model/lecture/said.js'
import type { Sentence } from '../../../model/lecture/said.js'
import { stepActions, stepKey } from '../../../model/lecture/types.js'
import type { Circled, LectureView, Retell, ToldLine } from '../../../model/lecture/types.js'
import type { LectureApi, StateReply } from '../api.js'
import type { Picked, Ring } from './pen.js'
import { useTalk } from './tell-talk.js'
import type { Talk } from './tell-talk.js'

/** 要白板翻到哪、哪个圈闪一下。`n` 变了就再翻一次。 */
export interface Goto { readonly at: string; readonly ring?: string | undefined; readonly n: number }
/** 讲的一段。`visit`：指着哪一次讲的，同一次里接着说的话并在一起。 */
export interface TellLine extends ToldLine { readonly visit?: number }
export interface Draft { readonly text: string; readonly spot?: Picked | undefined; /** 正在改第几句，没有就是新的一句。 */ readonly at?: number | undefined }
/** 重放导师当时讲这一处的话。`saying` 是正在说的那一句。 */
export interface Hearing { readonly id: string; readonly saying: string }

export interface RetellSide {
  /** 面板打开着。 */
  readonly on: boolean
  readonly stage: 'tell' | 'wait' | 'heard'
  readonly busy: boolean
  /** 开口讲；`typing` 时是在打字。 */
  readonly talk: Talk
  readonly typing: boolean
  readonly type: (on: boolean) => void
  readonly lines: readonly TellLine[]
  readonly draft: Draft
  readonly missed: boolean
  readonly covered: boolean
  readonly open: Retell | undefined
  readonly last: HeardRetell | undefined
  /** 上一次听过的，用来比这一遍少了几处。 */
  readonly before: HeardRetell | undefined
  readonly gaps: readonly Gap[]
  readonly picked: string | null
  readonly hearing: Hearing | null
  readonly rings: readonly Ring[]
  readonly goto: Goto | null
  /** 导师停下了，却没有标。 */
  readonly lost: boolean
  readonly declined: boolean
  readonly rounds: number
  readonly start: () => void
  readonly show: () => void
  readonly close: () => void
  readonly decline: () => void
  readonly again: () => void
  /** 上一遍是开口讲的，这一遍从头讲；想接着改上一遍，就把它拿回来。 */
  readonly reuse: (() => void) | undefined
  readonly point: (picked: Picked | null) => void
  readonly write: (text: string) => void
  readonly unpoint: () => void
  readonly add: () => void
  readonly change: (at: number) => void
  readonly drop: (at: number) => void
  readonly peek: () => void
  readonly finish: () => void
  readonly retry: () => void
  readonly pick: (gap: Gap) => void
  readonly hear: (gap: Gap) => void
}

/** 导师讲这样东西时说过的话：画它的那一步，和后来在它身上动的几步。 */
export function saysAbout({ segments }: LectureView, at: string): Sentence[] {
  const [id, step, side] = at.split(':')
  const segment = segments.find((one) => one.id === id)
  const made = segment?.steps[Number(step)]
  if (!segment || !made) return []
  const start = side === 'v' ? made.beside : made.do
  const target = start && 'id' in start ? start.id : undefined
  const more = target === undefined ? [] : segment.steps.slice(Number(step) + 1).filter(({ do: action }) => action && 'target' in action && action.target === target)
  return [made, ...more].map(({ say }) => ({ text: shownOf(say), aloud: aloudOf(say) })).filter(({ text }) => text).slice(0, 4)
}
/** 换他来讲时，白板先翻到第一张图那里：指着图讲最好讲。导师讲错了、整张划掉的不算。 */
function firstPicture({ segments }: LectureView): string | undefined {
  const crossed = new Set(segments.flatMap(({ steps, dropped }) => (dropped ? [] : steps.flatMap(({ do: action }) => (action?.type === 'cross' && action.snippet === undefined ? [action.target] : [])))))
  const all = segments.filter(({ kind, dropped }) => kind === 'lesson' && !dropped).flatMap(({ id, steps }) => steps.flatMap((step, i) =>
    stepActions(step).flatMap(action => 'id' in action && !crossed.has(action.id)
      ? [{ key: stepKey(id, i) + (action === step.beside ? ':v' : ''), picture: action.type !== 'write' && action.type !== 'derive' }] : [])))
  return (all.find(({ picture }) => picture) ?? all[0])?.key
}

/** 说的是整张图。圈太大，只在看它的时候画。 */
const whole = ({ spots }: Circled): boolean => spots.length === 1 && spots[0] === 'r0,0,1,1'
const EMPTY: Draft = { text: '' }
/** 测试用。 */
export const resetRetellForTests = (): void => halves.clear()
/** 讲到一半去看小测、回了主页：讲过的先记着，回来接着讲。交了就不留。 */
const halves = new Map<string, { readonly lines: readonly TellLine[]; readonly draft: Draft; readonly typing: boolean }>()
const ringId = (circled: Circled, n: number | string): string => [n, circled.at, ...circled.spots].join('|')
const sameSpot = (a: Circled, b: Circled): boolean => ringId(a, '') === ringId(b, '')
/** 指着同一处一直讲，讲到这么长就另起一段，导师好一段段标。 */
const ROOMY = 160

/** 讲过的每一段指着哪。同一处讲了几次，只画一个圈，编号写在一起。 */
function told(lines: readonly TellLine[], draft: Draft): Ring[] {
  const spots: { readonly circled: Circled; readonly nos: number[] }[] = []
  lines.forEach(({ circled }, i) => {
    if (!circled || draft.at === i) return
    const known = spots.find((one) => sameSpot(one.circled, circled))
    if (known) known.nos.push(i + 1)
    else spots.push({ circled, nos: [i + 1] })
  })
  const now = draft.spot && !spots.some(({ circled }) => sameSpot(circled, draft.spot!.circled)) ? draft.spot : undefined
  return [
    ...spots.map(({ circled, nos }): Ring => ({ id: ringId(circled, 'told'), circled, thinking: false, tag: nos.join('·'), now: draft.spot !== undefined && sameSpot(circled, draft.spot.circled) })),
    ...(now ? [{ id: ringId(now.circled, 'now'), circled: now.circled, raw: now.raw, thinking: false, now: true }] : []),
  ]
}

export function useRetell({ api, act, lecture, running, speak }: {
  readonly api: LectureApi
  readonly act: (task: () => Promise<StateReply>) => Promise<boolean>
  readonly lecture: LectureView | null | undefined
  readonly running: boolean
  /** 念一句话，念完叫一声。返回停止函数。 */
  readonly speak: (text: string, onEnd: () => void) => () => void
}): RetellSide | undefined {
  const [on, setOn] = useState(false)
  const [telling, setTelling] = useState(false)
  const [lines, setLines] = useState<readonly TellLine[]>([])
  const [typing, setTyping] = useState(false)
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [missed, setMissed] = useState(false)
  const [covered, setCovered] = useState(true)
  const [busy, setBusy] = useState(false)
  const [declined, setDeclined] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  const [hearing, setHearing] = useState<Hearing | null>(null)
  const [goto, setGoto] = useState<Goto | null>(null)
  const [lost, setLost] = useState(false)
  const quiet = useRef<() => void>(() => undefined)
  /** 每换一处来指，就是新的一次。话是过一会儿才变成字的，要记得那时候指着哪。 */
  const visit = useRef(0)
  const spots = useRef(new Map<number, Circled>())
  /** 开口讲到一半去改一个听错的字，改完接着开口讲。 */
  const back = useRef(false)
  const latest = useRef(lines)
  latest.current = lines
  const put = (next: readonly TellLine[]): void => { latest.current = next; setLines(next) }

  const locale = lecture?.lecture.locale
  const askEars = api.ears
  const ears = useCallback(() => askEars!(locale ?? 'zh'), [askEars, locale])
  const talk = useTalk({
    ears: askEars && ears, wanted: on && telling && locale !== undefined,
    onText: (text, tag) => {
      const all = latest.current
      const end = all.at(-1)
      const circled = spots.current.get(tag)
      const packed = all.length >= TELL_LINES
      if (end && ((end.visit === tag && end.text.length + text.length <= ROOMY) || packed)) put([...all.slice(0, -1), { ...end, text: joined(end.text, text).slice(0, TELL_LENGTH) }])
      else put([...all, { text: text.slice(0, TELL_LENGTH), spoken: true, visit: tag, ...(circled ? { circled } : {}) }])
      if (packed) void talk.stop()
    },
  })
  const aim = (next: Picked | undefined): void => { visit.current += 1; if (next) spots.current.set(visit.current, next.circled); talk.mark(visit.current) }

  const open = lecture ? openRetell(lecture.lecture) : undefined
  const last = lecture ? lastHeard(lecture.lecture) : undefined
  const before = lecture && last ? lastHeard(lecture.lecture, last.no) : undefined
  const gaps = useMemo(() => (last ? gapsOf(last) : []), [last])
  const stage = telling ? 'tell' : open ? 'wait' : last ? 'heard' : 'tell'
  const slot = lecture ? `${lecture.lecture.sessionId} ${lecture.lecture.createdAt} ${last?.no ?? 0}` : ''
  useEffect(() => { if (telling) { if (lines.length > 0 || draft.text.trim()) halves.set(slot, { lines, draft, typing }); else halves.delete(slot) } }, [telling, slot, lines, draft, typing])

  const turn = (at: string | undefined, ring?: string): void => { if (at !== undefined) setGoto((was) => ({ at, ring, n: (was?.n ?? 0) + 1 })) }
  const hush = (): void => { quiet.current(); quiet.current = () => undefined; setHearing(null) }
  useEffect(() => () => quiet.current(), [])

  // 导师停下来却没有标：说一声，别让人干等
  const waiting = on && stage === 'wait'
  useEffect(() => {
    setLost(false)
    if (!waiting || running) return undefined
    const timer = setTimeout(() => setLost(true), 2500)
    return () => clearTimeout(timer)
  }, [waiting, running, open?.toldAt])

  const ringOf = (gap: Gap): string | undefined => gap.shown && ringId(gap.shown, gap.id)
  const pick = (gap: Gap): void => { setPicked(gap.id); turn(gap.shown?.at, ringOf(gap)) }
  // 标好了：把听完的感想念出来，先翻到第一处没讲清的；都讲清了，就停在刚才指着讲的那张图上，不跳回最前面
  const heardNo = on && stage === 'heard' ? last?.no : undefined
  const seen = useRef<number | undefined>(undefined)
  useEffect(() => {
    if (heardNo === undefined || !last || seen.current === heardNo) return
    seen.current = heardNo
    hush()
    if (gaps[0]) pick(gaps[0])
    if (!gaps[0]?.shown) turn(last.lines.findLast(({ circled }) => circled)?.circled?.at ?? firstPicture(lecture!))
    quiet.current = speak(aloudOf(last.back.say), () => undefined)
  }, [heardNo])

  if (!api.retell || !lecture) return undefined
  const tell = api.retell

  /** `at`：先翻到哪。再讲一遍时，从没讲清的那一处开始。 */
  const begin = (from: readonly TellLine[], at = firstPicture(lecture)): void => { hush(); talk.drop(); aim(undefined); setTyping(from.length > 0); put(from); setDraft(EMPTY); setMissed(false); setCovered(true); setPicked(null); setTelling(true); setOn(true); turn(at) }
  const send = async (all: readonly TellLine[]): Promise<void> => {
    setBusy(true)
    const said = all.map(({ text, circled, spoken }): ToldLine => ({ text, ...(circled ? { circled } : {}), ...(spoken ? { spoken } : {}) }))
    try { if (await act(() => tell(said))) { halves.delete(slot); setTelling(false); setDraft(EMPTY); setPicked(null) } } finally { setBusy(false) }
  }
  /** 写好的这一句放进去：新的排最后，改的还在原来的位置。 */
  const settled = (): readonly TellLine[] => {
    const text = draft.text.trim()
    const all = latest.current
    if (!text) return all
    const next: TellLine = { text, ...(draft.spot ? { circled: draft.spot.circled } : {}) }
    // 改听错的字，还是他说的话
    return draft.at === undefined ? [...all, next].slice(0, TELL_LINES) : all.map((line, i) => (i === draft.at ? { ...next, ...(line.spoken ? { spoken: true } : {}) } : line))
  }
  /** 有讲到一半的就接着讲，没有返回 false。 */
  const resume = (): boolean => {
    const half = halves.get(slot)
    if (!half) return false
    // 收起来过，还在原来那儿
    if (telling) { setOn(true); turn(firstPicture(lecture)); return true }
    const { at, spot } = half.draft
    begin(half.lines.map(({ visit: _visit, ...line }) => line))
    setDraft(half.draft)
    setTyping(half.typing)
    if (at === undefined) aim(spot)
    return true
  }
  const again = last?.lines ?? []
  const aloud = again.some(({ spoken }) => spoken)
  const firstGap = gaps.find(({ shown }) => shown)?.shown?.at

  const right = last && stage === 'heard' ? last.back.marks.flatMap(({ line, heard }, i): Ring[] => {
    const circled = last.lines[line - 1]?.circled
    // 同一句里有没讲对的，那一处就只画没讲对的圈
    const mixed = last.back.marks.some((mark) => mark.line === line && mark.heard !== 'right')
    return heard === 'right' && circled && !mixed ? [{ id: ringId(circled, `ok${i}`), circled, thinking: false, tone: 'right' }] : []
  }) : []
  const rings: Ring[] = !on ? [] : stage === 'heard'
    ? [...right, ...gaps.flatMap((gap): Ring[] => (gap.shown && (gap.id === picked || !whole(gap.shown)) ? [{ id: ringOf(gap)!, circled: gap.shown, thinking: false, tone: 'wrong', ...(gap.id === picked ? { note: gap.note } : {}) }] : []))]
    : told(stage === 'wait' ? open!.lines : lines, stage === 'tell' ? draft : EMPTY)

  return {
    on, stage, busy, talk, typing, lines, draft, missed, covered: on && stage === 'tell' && covered, open, last, before, gaps, picked, hearing, rings, goto, lost, declined, rounds: last?.no ?? 0,
    start: () => { setDeclined(false); if (!resume()) begin([]) },
    show: () => { setOn(true); if (gaps[0]) pick(gaps[0]) },
    close: () => { hush(); void talk.stop(); setOn(false); if (stage !== 'tell') setTelling(false) },
    decline: () => setDeclined(true),
    // 上一遍是开口讲的，就再从头讲一遍；打字的，在上一遍上改
    again: () => { if (!resume()) begin(aloud ? [] : again, firstGap) },
    reuse: aloud && lines.length === 0 ? () => { put(again); setTyping(true) } : undefined,
    type: (next) => {
      back.current = false
      if (next) void talk.stop()
      else if (draft.text.trim()) put(settled())
      setTyping(next)
      setDraft((was) => (next ? was : { text: '', spot: was.at === undefined ? was.spot : undefined }))
      // 打字时指着的那一处，开口讲也接着指
      if (!next) aim(draft.at === undefined ? draft.spot : undefined)
    },
    point: (next) => { setMissed(next === null); if (next) { setDraft((was) => ({ ...was, spot: next })); aim(next) } },
    write: (text) => setDraft((was) => ({ ...was, text })),
    unpoint: () => { setDraft((was) => ({ ...was, spot: undefined })); aim(undefined) },
    add: () => { put(settled()); setDraft(EMPTY); setMissed(false); if (back.current) { back.current = false; setTyping(false); aim(undefined) } },
    // 手上写到一半的先放好，再去改别的
    change: (at) => { const kept = settled(); const line = kept[at]; if (line && draft.at !== at) { if (!typing) back.current = true; void talk.stop(); setTyping(true); put(kept); setDraft({ text: line.text, at, ...(line.circled ? { spot: { circled: line.circled, raw: [] } } : {}) }); turn(line.circled?.at) } },
    drop: (at) => { put(lines.filter((_, i) => i !== at)); if (draft.at === at) setDraft(EMPTY); else if (draft.at !== undefined && draft.at > at) setDraft({ ...draft, at: draft.at - 1 }) },
    peek: () => setCovered(!covered),
    finish: () => {
      if (busy) return
      setBusy(true)
      // 最后一句可能还没变成字，等它。没转成的先不交，再点一次才算不要了
      const skip = talk.trouble !== null && talk.pending > 0
      if (skip) talk.drop()
      void (skip ? Promise.resolve(true) : talk.stop()).then((clear) => { const all = settled(); if (clear && all.length > 0) void send(all); else setBusy(false) })
    },
    retry: () => { if (open) void send(open.lines) },
    pick,
    hear: (gap) => {
      hush()
      pick(gap)
      const says = gap.shown ? saysAbout(lecture, gap.shown.at) : []
      const next = (i: number): void => {
        const saying = says[i]
        if (saying === undefined) { hush(); return }
        setHearing({ id: gap.id, saying: saying.text })
        quiet.current = speak(saying.aloud, () => next(i + 1))
      }
      next(0)
    },
  }
}
