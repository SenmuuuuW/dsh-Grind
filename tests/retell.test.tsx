// @vitest-environment jsdom
/** 「换你来讲」的界面：讲不讲由学习者定，关键的字先挡住，讲对讲错标在他自己的话上，再讲一遍时答案先不露。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { curvesOf } from '../src/client/lecture/circle/spots.js'
import { retellEn, retellZh } from '../src/client/lecture/retell-text.js'
import { resetRetellForTests, saysAbout } from '../src/client/lecture/views/retell-state.js'
import { Stage } from '../src/client/lecture/views/stage.js'
import { setLocale } from '../src/client/text.js'
import { hardIn, piecesOf } from '../src/model/lecture/retell.js'
import type { LectureApi, StateReply } from '../src/client/lecture/api.js'
import type { HeardBack, LectureView, Segment, ToldLine } from '../src/model/lecture/types.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const at = '2026-12-25T00:00:00.000Z'
const lesson: Segment = {
  v: 1, id: 's1', sessionId: 'a.l1', seq: 1, kind: 'lesson', title: '热茶', createdAt: at, last: true, steps: [
    { say: '一杯茶。', do: { type: 'write', id: 'cup', text: '茶 **90 度**' } },
    { say: '掉得最猛。', do: { type: 'plot', id: 'tea', fn: '20 + 70 * e^(-0.09 * x)', xMin: 0, xMax: 40, label: '茶的温度' } },
    { say: '看右边这一段，越来越平。', do: { type: 'point', target: 'tea', x: 38 } }, { say: '讲完了。' }],
}
const END = { at: 's1:1', spots: ['x0:36.000:40.000'], words: '曲线上，横轴 38 附近' }
const ROUND_1: HeardBack = {
  marks: [{ line: 1, quote: '一开始凉得快', heard: 'right' }, { line: 1, quote: '最后变成 0 度', heard: 'wrong', note: '停在 20 度，不是 0。', shown: END }, { line: 2, heard: 'right' }],
  missed: [{ what: '一开始是几度', note: '是 90 度。', shown: { at: 's1:0', spots: ['u2-5'], words: '「90 度」' } }], hard: ['指数衰减'], why: '为什么会停？', say: '最后那里我糊涂了。',
}

let view: LectureView
let running: boolean
let sent: (readonly ToldLine[])[]
let refresh: () => Promise<void>
const cleanup: (() => void)[] = []
beforeEach(() => {
  view = { lecture: { v: 1, sessionId: 'a.l1', topic: '热茶', locale: 'zh', createdAt: at, cursor: { segmentId: 's1', step: 3 }, finishedAt: at, heardTo: 1 }, segments: [lesson] }
  running = false; sent = []; resetRetellForTests()
  setLocale('zh'); localStorage.clear()
  Element.prototype.scrollTo = () => {}
  HTMLCanvasElement.prototype.getContext = (() => null) as never
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
})
afterEach(async () => { await act(async () => { while (cleanup.length) cleanup.pop()!() }); vi.unstubAllGlobals(); vi.useRealTimers() })

async function open(tutor = true, shared = false): Promise<void> {
  const now = (): StateReply => ({ view, tutorRunning: running })
  const plain = async (): Promise<StateReply> => now()
  const api: LectureApi = {
    state: plain, start: plain, more: plain, guess: plain, reply: plain, anchor: plain, cursor: plain, question: plain,
    ...(tutor ? { retell: async (lines: readonly ToldLine[]) => {
      sent.push(lines); running = true
      const had = view.lecture.retells ?? []
      view = { ...view, lecture: { ...view.lecture, retells: [...had, { no: had.length + 1, lines: [...lines], toldAt: at }] } }
      return now()
    } } : {}),
  }
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  cleanup.push(() => { root.unmount(); container.remove() })
  let signal = 0
  refresh = async () => { signal += 1; await act(async () => { root.render(<Stage api={api} signal={signal} shared={shared} />) }); await settle() }
  await refresh()
}
/** 导师听完，标好了。 */
const mark = async (back: HeardBack): Promise<void> => {
  running = false
  view = { ...view, lecture: { ...view.lecture, retells: view.lecture.retells!.map((one, i, all) => (i === all.length - 1 ? { ...one, back } : one)) } }
  await refresh()
}
const settle = (ms = 20): Promise<void> => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)) })
const $ = (selector: string): HTMLElement => { const el = document.querySelector<HTMLElement>(selector); if (!el) throw new Error(`no ${selector} in ${document.body.textContent}`); return el }
const has = (selector: string): boolean => document.querySelector(selector) !== null
const all = (selector: string): string[] => [...document.querySelectorAll(selector)].map((el) => el.textContent ?? '')
const press = async (name: string, n = 0): Promise<void> => { await act(async () => { const el = document.querySelectorAll<HTMLElement>(`[data-dt2-wb-act="${name}"]`)[n]; if (!el) throw new Error(`no ${name}`); el.click() }); await settle() }
const write = async (words: string): Promise<void> => {
  await act(async () => { const el = $('[name="tell"]') as HTMLTextAreaElement; Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, words); el.dispatchEvent(new Event('input', { bubbles: true })) })
}
const key = async (name: string, more: KeyboardEventInit = {}): Promise<void> => { await act(async () => { $('[name="tell"]').dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...more })) }) }
/** 讲两句，交给导师。 */
const tell = async (...lines: string[]): Promise<void> => { for (const line of lines) { await write(line); await key('Enter') } await press('tell-finish') }

describe('讲不讲由学习者定', () => {
  it('下课时问一声，不抢小测的主按钮；说不用就收起来，还留着后悔的门', async () => {
    await open()
    expect($('.dt2-wb-retell').textContent).toContain('费曼学习法')
    expect($('[data-dt2-wb-act="retell"]').className).not.toContain('accent')
    await press('retell-no')
    expect(has('.dt2-wb-retell')).toBe(false)
    expect(has('[data-dt2-wb-tell]')).toBe(false)
    await press('retell')
    expect($('[data-dt2-wb-tell]').dataset.dt2WbTell).toBe('tell')
  })
  it('没有导师在的地方不问：试听课、存下来发给别人的课', async () => {
    await open(false, true)
    expect(has('[data-dt2-wb-end]')).toBe(true)
    expect(has('.dt2-wb-retell')).toBe(false)
  })
})

describe('讲的时候', () => {
  it('板书收起来，面前只留图和数据，结尾卡让开；点「翻看白板」整块都在', async () => {
    await open()
    await press('retell')
    expect($('[data-dt2-wb-desk]').dataset.dt2WbDesk).toBe('1')
    expect(all('.dt2-wb-fact')).toEqual(['茶 90 度'])
    expect(has('.dt2-wb-note')).toBe(false)
    expect(has('[data-dt2-wb-end]')).toBe(false)
    await press('peek')
    expect(has('[data-dt2-wb-desk]')).toBe(false)
    expect(has('.dt2-wb-note')).toBe(true)
    expect(has('[data-covered]')).toBe(false)
    await press('peek')
    expect(has('[data-dt2-wb-desk]')).toBe(true)
  })
  it('没有图、也没有数据的课：照旧用整块白板，关键的字挡住', async () => {
    view = { ...view, segments: [{ ...lesson, steps: [{ say: '记一句。', do: { type: 'write', id: 'cup', text: '热往 **冷** 的地方跑' } }, { say: '讲完了。' }] }], lecture: { ...view.lecture, cursor: { segmentId: 's1', step: 1 } } }
    await open()
    await press('retell')
    expect(has('[data-dt2-wb-desk]')).toBe(false)
    expect(has('[data-covered]')).toBe(true)
    await press('peek')
    expect(has('[data-covered]')).toBe(false)
  })
  it('回车说完一句；选字时的回车不算；没点加号的那句也一起交；改旧句子时，写到一半的不丢', async () => {
    await open()
    await press('retell')
    expect(($('[data-dt2-wb-act="tell-finish"]') as HTMLButtonElement).disabled).toBe(true)
    await write('一开始凉得快')
    await key('Enter', { isComposing: true })
    expect(all('.dt2-wb-told li')).toEqual([])
    await key('Enter')
    await write('写到一半')
    await press('tell-change', 0)
    expect(all('.dt2-wb-told li')).toEqual(['一开始凉得快', '写到一半'])
    expect(($('[name="tell"]') as HTMLTextAreaElement).value).toBe('一开始凉得快')
    await write('一开始凉得很快'); await key('Enter')
    await write('最后停住')
    await press('tell-finish')
    expect(sent).toEqual([[{ text: '一开始凉得很快' }, { text: '写到一半' }, { text: '最后停住' }]])
  })
  it('讲到一半收起来（Escape 也行），再打开还在；空格不会让课自己放起来', async () => {
    await open()
    await press('retell')
    await write('一开始凉得快'); await key('Enter')
    await key(' ')
    await key('Escape')
    expect(has('[data-dt2-wb-tell]')).toBe(false)
    expect(has('[data-dt2-wb-end]')).toBe(true)
    await press('retell')
    expect(all('.dt2-wb-told li')).toEqual(['一开始凉得快'])
    expect(sent).toEqual([])
  })
})

describe('讲到一半走开', () => {
  const leave = (): Promise<void> => act(async () => { while (cleanup.length) cleanup.pop()!() })
  it('去看小测、回主页再回来，讲过的几句和写到一半的都在；交了就不留', async () => {
    await open()
    await press('retell')
    await write('一开始凉得快'); await key('Enter')
    await write('写到一半')
    await leave()
    await open()
    expect(has('[data-dt2-wb-tell]')).toBe(false)
    await press('retell')
    expect(all('.dt2-wb-told li')).toEqual(['一开始凉得快'])
    expect(($('[name="tell"]') as HTMLTextAreaElement).value).toBe('写到一半')
    await press('tell-finish')
    expect(sent).toEqual([[{ text: '一开始凉得快' }, { text: '写到一半' }]])
    await leave()
    view = { ...view, lecture: { ...view.lecture, retells: undefined } }
    await open()
    await press('retell')
    expect(all('.dt2-wb-told li')).toEqual([])
  })
})

describe('导师听完', () => {
  it.each(['zh', 'en'] as const)('漏评的原话在面板和结尾都不会被夸成全对 %s', async locale => {
    setLocale(locale)
    view = { ...view, lecture: { ...view.lecture, locale } }
    await open()
    await press('retell')
    await tell('一字节有八个比特。', '三字节有十一个比特。')
    const label = locale === 'zh' ? '未核对' : 'not reviewed'
    await mark({ marks: [{ line: 1, heard: 'right' }, { line: 2, quote: '三字节', heard: 'right' }], missed: [], hard: [], say: '全部讲对。' })
    expect($('.dt2-wb-tell .dt2-wb-caption').textContent).not.toContain('全部讲对')
    const item = $('.dt2-wb-tell li:nth-child(2)')
    expect(item.dataset.heard).toBe('none')
    expect(item.textContent).toContain('三字节有十一个比特。')
    expect(item.textContent?.toLowerCase()).toContain(label)
    expect(has('[data-dt2-wb-gap]')).toBe(false)
    await press('retell-close')
    expect($('.dt2-wb-retell').textContent?.toLowerCase()).toContain(label)
    expect($('.dt2-wb-retell').textContent).not.toMatch(/没有讲错|nothing wrong/)
    await press('retell-again')
    expect(all('.dt2-wb-told li')).toEqual(['一字节有八个比特。', '三字节有十一个比特。'])
  })
  it('对的和不对的分开标在他自己的话上；说得出其实是怎样；漏的也在', async () => {
    await open()
    await press('retell')
    await tell('一开始凉得快，最后变成 0 度', '这叫指数衰减')
    expect($('[data-dt2-wb-tell]').dataset.dt2WbTell).toBe('wait')
    await mark(ROUND_1)
    expect($('[data-dt2-wb-tell]').dataset.dt2WbTell).toBe('heard')
    expect(has('[data-covered]')).toBe(false)
    expect([...document.querySelectorAll<HTMLElement>('.dt2-wb-piece[data-heard]')].map((el) => [el.dataset.heard, el.textContent])).toEqual([['right', '一开始凉得快'], ['wrong', '最后变成 0 度'], ['right', '这叫指数衰减']])
    expect([...document.querySelectorAll<HTMLElement>('[data-dt2-wb-gap]')].map((el) => el.dataset.dt2WbGap)).toEqual(['wrong', 'missed'])
    expect($('[data-dt2-wb-gap="wrong"]').textContent).toContain('停在 20 度，不是 0。')
    expect($('.dt2-wb-tell .dt2-wb-caption').textContent).toBe('最后那里我糊涂了。')
    expect(document.querySelectorAll('.dt2-wb-tell .dt2-btn-accent')).toHaveLength(1)
  })
  it('回去听这里：把导师当时讲这一处的几句再念一遍', async () => {
    expect(saysAbout(view, 's1:1')).toEqual([{ text: '掉得最猛。', aloud: '掉得最猛。' }, { text: '看右边这一段，越来越平。', aloud: '看右边这一段，越来越平。' }])
    expect(saysAbout(view, 's1:0')).toEqual([{ text: '一杯茶。', aloud: '一杯茶。' }])
    expect(saysAbout(view, 's9:0')).toEqual([])
    await open()
    await press('retell'); await tell('最后变成 0 度', '这叫指数衰减'); await mark(ROUND_1)
    await press('gap-hear')
    expect($('.dt2-wb-tell .dt2-wb-caption').textContent).toBe(`${retellZh.heardHearing}掉得最猛。`)
  })
  it('导师停下了却没标：说一声，能请它再听一遍，讲的话不用重打', async () => {
    await open()
    await press('retell'); await tell('一开始凉得快')
    running = false; await refresh()
    expect(has('[data-dt2-wb-act="retell-retry"]')).toBe(false)
    await settle(2600)
    expect($('.dt2-wb-tell .dt2-wb-caption').textContent).toBe(retellZh.heardLost)
    await press('retell-retry')
    expect(sent).toEqual([[{ text: '一开始凉得快' }], [{ text: '一开始凉得快' }]])
  })
})

describe('再用更简单的话讲一遍', () => {
  it('上次讲的都在；漏的、难懂的词摆着，答案要点「看一眼」才露；又用难词马上提醒', async () => {
    await open()
    await press('retell'); await tell('一开始凉得快，最后变成 0 度', '这叫指数衰减'); await mark(ROUND_1)
    await press('retell-again')
    expect(all('.dt2-wb-told li')).toEqual(['一开始凉得快，最后变成 0 度', '这叫指数衰减'])
    expect(all('.dt2-wb-todo li')).toEqual(['讲讲「一开始是几度」', '不用「指数衰减」这个词', '顺便说说：为什么会停？'])
    expect($('.dt2-wb-tell').textContent).not.toContain('20 度')
    await press('peek')
    expect($('.dt2-wb-todo').textContent).toContain('停在 20 度，不是 0。')
    expect(has('[data-kind="hard"][data-used]')).toBe(true)
    await press('tell-change', 1)
    expect($('.dt2-wb-tell .dt2-wb-caption').textContent).toBe(retellZh.tellUsed('指数衰减'))
    await write('越来越接近 20 度'); await key('Enter')
    expect(has('[data-kind="hard"][data-used]')).toBe(false)
  })
  it('先翻到没讲清的那一处；头一遍翻到第一张图，导师划掉的那张不算', async () => {
    const wrong: Segment = { ...lesson, id: 's0', seq: 0, last: undefined, title: '画错了', steps: [{ say: '先看这张。', do: { type: 'bars', id: 'bad', items: [{ label: '甲', value: 1 }, { label: '乙', value: 2 }] } }] }
    const fix: Segment = { ...lesson, id: 's2', seq: 2, kind: 'answer', last: undefined, title: '更正', correction: true, anchor: 's0:0', steps: [{ say: '这张画错了。', do: { type: 'cross', target: 'bad' } }] }
    view = { ...view, segments: [wrong, lesson, fix] }
    await open()
    await press('retell')
    expect($('[data-lit]').dataset.at).toBe('s1:1')
    await tell('一杯茶是 80 度')
    await mark({ marks: [{ line: 1, heard: 'wrong', note: '是 90 度。', shown: { at: 's1:0', spots: ['u2-5'], words: '「90 度」' } }], missed: [], hard: [], say: '嗯？' })
    await press('retell-again')
    expect($('[data-lit]').dataset.at).toBe('s1:0')
  })
  it('都讲清了，说这一遍比上一遍少了几处；结尾卡只说事实，不打分', async () => {
    await open()
    await press('retell'); await tell('最后变成 0 度', '这叫指数衰减'); await mark(ROUND_1)
    await press('retell-again'); await press('tell-finish')
    await mark({ marks: [{ line: 1, heard: 'right' }, { line: 2, heard: 'right' }], missed: [], hard: [], say: '听懂了。' })
    expect($('.dt2-wb-less').textContent).toBe('上一遍有 2 处没讲清，这一遍都讲清了。')
    await press('retell-close')
    expect($('.dt2-wb-retell p').textContent).toBe('你讲过 2 遍。最近这一遍，2 处讲对了，没有讲错的地方。')
    expect($('.dt2-wb-retell').textContent).not.toMatch(/%|分数|掌握/)
  })
})

describe('小地方', () => {
  it('没有讲对的，就不说「0 处讲对了」', () => {
    expect(retellZh.retellDone(1, 0, 3)).toBe('你讲过 1 遍。最近这一遍，还有 3 处没讲清。')
    expect(retellZh.toolHeard(0, 2)).toBe('听你讲了一遍：2 处没讲清')
    expect(retellEn.retellDone(1, 0, 3)).toBe('You explained it once. Last time: 3 not clear yet.')
    expect(retellEn.retellDone(2, 2, 0)).toBe('You explained it 2 times. Last time: 2 right, nothing wrong.')
  })
  it('一句话按标注切开，整句的标注管剩下的字；难词不分大小写', () => {
    const wrong = { line: 1, quote: '乙', heard: 'wrong' as const }
    const whole = { line: 1, heard: 'right' as const }
    expect(piecesOf('甲乙丙', [wrong, whole])).toEqual([{ text: '甲', mark: whole }, { text: '乙', mark: wrong }, { text: '丙', mark: whole }])
    expect(piecesOf('甲乙丙', [])).toEqual([{ text: '甲乙丙', mark: undefined }])
    expect(hardIn('It is Entropy', ['entropy', 'heat'])).toEqual(['entropy'])
  })
  it('一张图上后来又加了线，原来那条线的编号不变，圈不会跳到别的线上', () => {
    const svg = document.createElement('div')
    svg.innerHTML = '<path data-curve="后加的" class="dt2-wb-curve dt2-wb-curve-more"></path><path data-curve="" class="dt2-wb-curve"></path>'
    expect(curvesOf(svg).map((el) => el.getAttribute('data-curve'))).toEqual(['', '后加的'])
  })
})
