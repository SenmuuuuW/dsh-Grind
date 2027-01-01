// @vitest-environment jsdom
/** 开口讲：点了才开麦克风，说的话跟着指的东西一段段变成字，听错了能改；停下、出错、打字都不丢话。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { LectureApi, StateReply } from '../src/client/lecture/api.js'
import { EarError } from '../src/client/lecture/hear/ear.js'
import type { Ear, EarHooks, EarKind, EarOffer, EarTrouble } from '../src/client/lecture/hear/ear.js'
import { retellZh } from '../src/client/lecture/retell-text.js'
import { resetRetellForTests } from '../src/client/lecture/views/retell-state.js'
import { Stage } from '../src/client/lecture/views/stage.js'
import { setLocale } from '../src/client/text.js'
import type { HeardBack, LectureView, Segment, ToldLine } from '../src/model/lecture/types.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const at = '2026-12-25T00:00:00.000Z'
const lesson: Segment = {
  v: 1, id: 's1', sessionId: 'a.l1', seq: 1, kind: 'lesson', title: '热茶', createdAt: at, last: true, steps: [
    { say: '一杯茶。', do: { type: 'write', id: 'cup', text: '茶 90 度，屋里 20 度' } },
    { say: '掉得最猛。', do: { type: 'plot', id: 'tea', fn: '20 + 70 * e^(-0.09 * x)', xMin: 0, xMax: 40, label: '茶的温度' } },
    { say: '讲完了。' }],
}
const BACK: HeardBack = { marks: [{ line: 1, quote: '最后变成 0 度', heard: 'wrong', note: '停在 20 度。', shown: { at: 's1:1', spots: ['x0:36.000:40.000'], words: '曲线上，横轴 38 附近' } }], missed: [], hard: [], say: '最后那里我糊涂了。' }

/** 一只假耳朵：测试说一句，它就写一句。 */
interface Fake { hooks: EarHooks; tag: number; opened: number; stopped: number; dropped: number; retried: number; say(text: string): Promise<void>; finish: (() => void) | null }
let fake: Fake
let offer: EarOffer
let refuse: EarTrouble | null
let view: LectureView
let sent: (readonly ToldLine[])[]
let refresh: () => Promise<void>
const cleanup: (() => void)[] = []
const ear = (kind: EarKind): Ear => ({
  kind,
  open: async (tag, hooks) => {
    if (refuse) throw new EarError(refuse)
    Object.assign(fake, { hooks, tag, opened: fake.opened + 1 })
    return {
      mark: (next) => { fake.tag = next },
      stop: () => { fake.stopped += 1; return fake.finish ? new Promise((done) => { const last = fake.finish!; fake.finish = null; setTimeout(() => { last(); done() }, 5) }) : Promise.resolve() },
      retry: () => { fake.retried += 1 }, drop: () => { fake.dropped += 1 },
    }
  },
})
beforeEach(() => {
  resetRetellForTests()
  fake = { hooks: null as never, tag: -1, opened: 0, stopped: 0, dropped: 0, retried: 0, finish: null, say: (text) => run(() => fake.hooks.onText(text, fake.tag)) }
  offer = { ears: [ear('local'), ear('cloud')] }
  refuse = null; sent = []
  view = { lecture: { v: 1, sessionId: 'a.l1', topic: '热茶', locale: 'zh', createdAt: at, cursor: { segmentId: 's1', step: 2 }, finishedAt: at, heardTo: 1 }, segments: [lesson] }
  setLocale('zh'); localStorage.clear()
  Element.prototype.scrollTo = () => {}
  HTMLCanvasElement.prototype.getContext = (() => null) as never
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
})
afterEach(async () => { await act(async () => { while (cleanup.length) cleanup.pop()!() }); vi.unstubAllGlobals() })

const settle = (ms = 20): Promise<void> => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)) })
const run = async (task: () => void): Promise<void> => { await act(async () => { task() }); await settle(5) }
async function open(): Promise<void> {
  let running = false
  const now = async (): Promise<StateReply> => ({ view, tutorRunning: running })
  const api: LectureApi = {
    state: now, start: now, more: now, guess: now, reply: now, anchor: now, cursor: now, question: now, ears: async () => offer,
    retell: async (lines) => { sent.push(lines); running = true; const had = view.lecture.retells ?? []; view = { ...view, lecture: { ...view.lecture, retells: [...had, { no: had.length + 1, lines: [...lines], toldAt: at }] } }; return now() },
  }
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  cleanup.push(() => { root.unmount(); container.remove() })
  let signal = 0
  refresh = async () => { signal += 1; await act(async () => { root.render(<Stage api={api} signal={signal} />) }); await settle() }
  await refresh()
  await press('retell')
}
const $ = (selector: string): HTMLElement => { const el = document.querySelector<HTMLElement>(selector); if (!el) throw new Error(`no ${selector} in ${document.body.textContent}`); return el }
const has = (selector: string): boolean => document.querySelector(selector) !== null
const all = (selector: string): string[] => [...document.querySelectorAll(selector)].map((el) => el.textContent ?? '')
const press = async (name: string, n = 0): Promise<void> => { await act(async () => { const el = document.querySelectorAll<HTMLElement>(`[data-dt2-wb-act="${name}"]`)[n]; if (!el) throw new Error(`no ${name}`); el.click() }); await settle() }
const caption = (): string => $('.dt2-wb-tell .dt2-wb-caption').textContent ?? ''
const told = (): string[] => all('.dt2-wb-told li')

describe('开始之前', () => {
  it('不点就不开麦克风；话交给谁变成字先写明白；打字和开口讲都摆着，由学习者挑', async () => {
    await open()
    expect(fake.opened).toBe(0)
    expect($('.dt2-wb-choose').textContent).toContain(retellZh.talkNotes.local)
    expect(document.querySelectorAll('.dt2-wb-tell .dt2-btn-accent')).toHaveLength(1)
    await press('talk-by-cloud')
    expect($('.dt2-wb-choose').textContent).toContain(retellZh.talkNotes.cloud)
    await press('talk-type')
    expect(has('[name="tell"]')).toBe(true)
    expect(fake.opened).toBe(0)
  })
  it('没有能用的：直接打字，说清楚差什么', async () => {
    offer = { ears: [], lack: 'unprepared' }
    await open()
    expect(has('[name="tell"]')).toBe(true)
    expect($('.dt2-wb-lack-note').textContent).toBe(retellZh.talkLack.unprepared)
    expect(has('[data-dt2-wb-act="talk-back"]')).toBe(false)
  })
  it('没拿到麦克风：说怎么办，还能打字', async () => {
    refuse = 'denied'
    await open()
    await press('talk-open')
    expect($('[role="alert"]').textContent).toContain(retellZh.talkTrouble.denied)
    await press('talk-type')
    expect(has('[name="tell"]')).toBe(true)
  })
})

describe('正在讲', () => {
  it('同一处接着说的并在一段；停一下再讲，还接着', async () => {
    await open()
    await press('talk-open')
    expect($('[data-dt2-wb-talk]').dataset.dt2WbTalk).toBe('on')
    expect(document.querySelectorAll('.dt2-wb-tell .dt2-btn-accent')).toHaveLength(1)
    await fake.say('一开始凉得快。'); await fake.say('后来慢下来')
    expect(told()).toEqual(['一开始凉得快。后来慢下来'])
    await press('talk-pause')
    expect(fake.stopped).toBe(1)
    expect(caption()).toBe(retellZh.talkRest)
    await press('talk-open')
    await fake.say('越来越平')
    expect(told()).toEqual(['一开始凉得快。后来慢下来，越来越平'])
  })
  it('还没变成字的说一声；没听出字来的，请他再说一遍，不留空的一段', async () => {
    await open()
    await press('talk-open')
    await run(() => fake.hooks.onPending(1))
    expect(told()).toEqual([retellZh.talkWriting])
    await run(() => { fake.hooks.onText('', fake.tag); fake.hooks.onPending(0) })
    expect(told()).toEqual([])
    expect(caption()).toBe(retellZh.talkUnheard)
  })
  it('听错了的字点一下就改；改的时候先不听，改完回到开口讲；还算是他说的', async () => {
    await open()
    await press('talk-open')
    await fake.say('一开始两得快')
    await press('tell-change')
    expect(fake.stopped).toBe(1)
    await act(async () => { const el = $('[name="tell"]') as HTMLTextAreaElement; Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, '一开始凉得快'); el.dispatchEvent(new Event('input', { bubbles: true })) })
    await press('tell-add')
    expect(has('[data-dt2-wb-talk="off"]')).toBe(true)
    await press('tell-finish')
    expect(sent).toEqual([[{ text: '一开始凉得快', spoken: true }]])
  })
  it('讲完了：等最后一句变成字再交，一句都不少', async () => {
    await open()
    await press('talk-open')
    await fake.say('一开始凉得快。')
    fake.finish = () => { fake.hooks.onText('最后停在 20 度。', fake.tag); fake.hooks.onPending(0) }
    await run(() => fake.hooks.onPending(1))
    await press('tell-finish'); await settle(40)
    expect(sent).toEqual([[{ text: '一开始凉得快。最后停在 20 度。', spoken: true }]])
    expect($('[data-dt2-wb-tell]').dataset.dt2WbTell).toBe('wait')
  })
  it('没转成的那几段留着：先不交，能再试；学习者说不要了，才交别的', async () => {
    await open()
    await press('talk-open')
    await fake.say('一开始凉得快。')
    await run(() => { fake.hooks.onPending(2); fake.hooks.onTrouble('busy') })
    expect($('[role="alert"]').textContent).toContain(retellZh.talkKept(2))
    expect(has('[data-dt2-wb-talk="off"]')).toBe(true)
    await press('talk-retry')
    expect(fake.retried).toBe(1)
    await run(() => fake.hooks.onTrouble('busy'))
    expect($('[data-dt2-wb-act="tell-finish"]').textContent).toBe(retellZh.talkSkip)
    expect(sent).toEqual([])
    await press('tell-finish'); await settle(20)
    expect(sent).toEqual([[{ text: '一开始凉得快。', spoken: true }]])
  })
  it('收起面板就放开麦克风，讲过的还在；关掉白板也放开', async () => {
    await open()
    await press('talk-open')
    await fake.say('一开始凉得快。')
    await press('tell-quit')
    expect(fake.stopped).toBe(1)
    await press('retell')
    expect(told()).toEqual(['一开始凉得快。'])
    expect(fake.opened).toBe(1)
  })
  it('切到后台：不偷偷听', async () => {
    await open()
    await press('talk-open')
    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true)
    await run(() => { document.dispatchEvent(new Event('visibilitychange')) })
    hidden.mockRestore()
    expect(fake.stopped).toBe(1)
  })
  it('开口讲和打字随时能换，两边的话都在', async () => {
    await open()
    await press('talk-open')
    await fake.say('一开始凉得快。')
    await press('talk-type')
    await act(async () => { const el = $('[name="tell"]') as HTMLTextAreaElement; Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, '后来慢'); el.dispatchEvent(new Event('input', { bubbles: true })) })
    await press('talk-back')
    expect(told()).toEqual(['一开始凉得快。', '后来慢'])
    await press('tell-finish')
    expect(sent).toEqual([[{ text: '一开始凉得快。', spoken: true }, { text: '后来慢' }]])
  })
})

describe('再讲一遍', () => {
  it('开口讲的从头讲；想在上一遍上改，也能拿回来', async () => {
    await open()
    await press('talk-open')
    await fake.say('最后变成 0 度')
    await press('tell-finish')
    view = { ...view, lecture: { ...view.lecture, retells: [{ ...view.lecture.retells![0]!, back: BACK }] } }
    await refresh()
    expect(caption()).toBe('最后那里我糊涂了。')
    await press('retell-again')
    expect(told()).toEqual([])
    expect(caption()).toBe(retellZh.tellAgainAloud)
    expect($('.dt2-wb-todo').textContent).toContain('最后变成 0 度')
    expect($('.dt2-wb-todo').textContent).not.toContain('停在 20 度')
    await press('tell-reuse')
    expect(told()).toEqual(['最后变成 0 度'])
  })
})
