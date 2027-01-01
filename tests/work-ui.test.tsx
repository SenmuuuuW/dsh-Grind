// @vitest-environment jsdom
/** 课后题的页面和手写板：一步一行地写、手写认成文字插在光标那一步、交上去、看导师说的第几步。组件是真的，接口是假的。 */
import type { ReactElement } from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CourseBoard } from '../src/client/course/index.js'
import { loadCourse, openLesson, resetCourseForTests, getCourse, showTab } from '../src/client/course/state.js'
import { COURSE_STYLES } from '../src/client/course/styles.js'
import { setLocale } from '../src/client/text.js'
import { AnswerRow } from '../src/client/ui/answer.js'
import { setPlain } from '../src/client/ui/plain.js'
import { rubbed, brought, strokeOf } from '../src/client/write/ink.js'
import { placed } from '../src/client/write/steps.js'
import { courseView } from '../src/model/course/guide.js'
import type { Course, PlanLesson, Quiz } from '../src/model/course/types.js'
import type { Work } from '../src/model/course/work.js'
import type { LectureView } from '../src/model/lecture/types.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const at = '2026-12-30T01:00:00.000Z'
const lesson = (id: string, title: string): PlanLesson => ({ id, kind: 'lesson', title, goal: '', points: ['要点一'], minutes: 20, day: 1 })
const course: Course = { v: 1, sessionId: 'a', kind: 'long', topic: '极限', locale: 'zh', createdAt: at, rounds: [], lastLesson: 0, confirmedAt: at, startOn: '2026-12-30', plan: { rev: 1, note: '', by: 'tutor', lessons: [lesson('l1', '极限'), lesson('l2', '导数')] } }
const quiz: Quiz = { v: 1, sessionId: 'a', lessonId: 'l1', no: 1, createdAt: at, answers: [0], questions: [{ question: '1 + 1 = ?', options: ['2', '3'], right: 0, why: '' }] }
const WAYS = { chosen: { provider: 'deepseek', model: 'flash', name: 'Flash', sees: true }, others: [], draws: true, mac: false }

const HEARD: LectureView = {
  lecture: { v: 1, sessionId: 'a--l1', topic: '极限', locale: 'zh', createdAt: at, finishedAt: at, heardTo: 1, cursor: { segmentId: 's1', step: 0 } },
  segments: [{ v: 1, id: 's1', kind: 'lesson', title: '极限', steps: [{ say: '讲完了。' }], createdAt: at, last: true } as unknown as LectureView['segments'][number]],
}

let work: Work
let running: boolean
let stale: string | undefined
let posts: { path: string; body: unknown }[]
let hand: { lines: string[] } | { code: string }
const cleanup: (() => void)[] = []

beforeEach(() => {
  work = { v: 1, sessionId: 'a', lessonId: 'l1', createdAt: at, question: '求两个根。', turns: [] }
  running = false; stale = undefined; posts = []; hand = { lines: ['x² = 4', 'x = 2'] }
  setLocale('zh'); resetCourseForTests(); localStorage.clear()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  vi.stubGlobal('Path2D', class {})
  HTMLCanvasElement.prototype.getContext = (() => new Proxy({}, { get: () => () => {}, set: () => true })) as never
  HTMLCanvasElement.prototype.toBlob = function toBlob(done) { done(new Blob(['png'], { type: 'image/png' })) }
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const { pathname, searchParams } = new URL(url, 'http://localhost')
    const path = pathname.replace('/diagnostic-tutor', '')
    const json = (body: unknown, status = 200) => ({ ok: status < 400, status, json: async () => body })
    if (path === '/book/eyes') return json({ ok: true, ways: WAYS })
    if (path === '/book/hand') { posts.push({ path, body: searchParams.get('model') }); return 'code' in hand ? json({ ok: false, error: { code: hand.code } }, 422) : json({ ok: true, ...hand }) }
    if (init?.method === 'POST') {
      const { sessionId: _, ...body } = JSON.parse(String(init.body)) as { sessionId: string; lines: string[]; stuck?: boolean; yes: boolean }
      posts.push({ path, body })
      if (path === '/course/work') { work = { ...work, turns: [...work.turns, { at, lines: body.lines, stuck: body.stuck }] }; running = true }
      if (path === '/course/work/skip') work = { ...work, skippedAt: at }
      if (path === '/course/work/bridge') work = { ...work, bridge: body.yes ? 'yes' : 'no' }
    }
    return json({ ok: true, view: path.startsWith('/course') ? courseView({ course, quizzes: [quiz], works: [work], lectureOf: (id) => (id === 'l1' ? HEARD : undefined) }) : null, tutorRunning: running, ...(stale ? { stale } : {}) })
  })
})
afterEach(async () => { await act(async () => { while (cleanup.length) cleanup.pop()!() }); vi.unstubAllGlobals() })

async function render(element: ReactElement): Promise<HTMLElement> {
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  cleanup.push(() => { root.unmount(); container.remove() })
  await act(async () => { root.render(element) })
  return container
}
const $ = <T extends Element = HTMLElement>(from: Element, selector: string): T => { const el = from.querySelector<T>(selector); if (!el) throw new Error(`no ${selector}`); return el }
const press = (el: HTMLElement): Promise<void> => act(async () => { el.click(); await new Promise((resolve) => { setTimeout(resolve, 0) }) })
const type = (el: HTMLTextAreaElement, text: string): Promise<void> => act(async () => { Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, text); el.dispatchEvent(new Event('input', { bubbles: true })) })
const key = (el: HTMLElement, name: string): Promise<void> => act(async () => { el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true })) })
const rows = (from: Element): string[] => [...from.querySelectorAll('textarea')].map(({ value }) => value)
/** 在手写板上画一笔。 */
async function draw(from: Element, dots: readonly (readonly [number, number])[]): Promise<void> {
  const sheet = $<SVGSVGElement>(from, '[data-dt2-pad]')
  const send = (name: string, [x, y]: readonly [number, number]): void => { sheet.dispatchEvent(Object.assign(new MouseEvent(name, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0, buttons: 1 }), { pointerId: 1, pointerType: 'mouse' })) }
  await act(async () => { send('pointerdown', dots[0]!); for (const dot of dots.slice(1)) send('pointermove', dot); send('pointerup', dots.at(-1)!) })
}
async function page(): Promise<HTMLElement> {
  const container = await render(<CourseBoard sessionId="a" onHome={() => {}} />)
  await act(async () => { await loadCourse('a'); await openLesson(getCourse().reply!.view!.lessons[0]!, 'work') })
  return container
}

describe('写一道课后题', () => {
  it('一步一行，回车写下一步；手写的认好插在光标那一步，写一半的留得住；交上去，导师说的那一步标出来', async () => {
    let it = await page()
    expect(it.textContent).toContain('求两个根。')
    expect($<HTMLButtonElement>(it, '[data-dt2-action="work-send"]').disabled).toBe(true)
    await type($(it, 'textarea'), '设 x² = 4')
    $<HTMLTextAreaElement>(it, 'textarea').setSelectionRange(8, 8)
    await key($(it, 'textarea'), 'Enter')
    expect(rows(it)).toEqual(['设 x² = 4', ''])
    await press($(it, '[data-dt2-hand="open"]'))
    await draw(it, [[10, 10], [40, 40], [70, 20]])
    const strokes = (): string | null => $(it, '[data-dt2-pad]').getAttribute('data-dt2-pad')
    expect(strokes()).toBe('1')
    // 擦掉、清空都退得回来
    await press($(it, '[data-dt2-hand="eraser"]'))
    await draw(it, [[25, 25]])
    expect(strokes()).toBe('0')
    await press($(it, '[data-dt2-hand="undo"]'))
    expect(strokes()).toBe('1')
    await press($(it, '[data-dt2-hand="edit"]'))
    // 手写板上还有没认的：先提醒，不交
    await press($(it, '[data-dt2-action="work-send"]'))
    expect($(it, '[data-dt2-hand-trouble]').dataset.dt2HandTrouble).toBe('left')
    await press($(it, '[data-dt2-hand-by="flash"]'))
    expect(rows(it)).toEqual(['设 x² = 4', 'x² = 4', 'x = 2'])
    expect(it.querySelectorAll('[data-dt2-pad] path[data-read]')).toHaveLength(1)
    // 关掉窗口再回来，写的还在
    await act(async () => { while (cleanup.length) cleanup.pop()!() })
    resetCourseForTests()
    it = await page()
    expect(rows(it)).toEqual(['设 x² = 4', 'x² = 4', 'x = 2'])
    await press($(it, '[data-dt2-action="work-stuck"]'))
    expect(posts.at(-1)).toEqual({ path: '/course/work', body: { lessonId: 'l1', lines: ['设 x² = 4', 'x² = 4', 'x = 2'], stuck: true } })
    expect($(it, '[data-dt2-work]').dataset.dt2Work).toBe('handed')
    expect(it.textContent).toContain('导师正在一步一步看')
    running = false
    work = { ...work, turns: [{ ...work.turns[0]!, review: { at, verdict: 'wrong', line: 3, say: '平方等于 4 的数有两个。' } }] }
    await act(async () => { await loadCourse('a') })
    expect(it.textContent).toContain('从第 3 步开始不对')
    expect($(it, 'li[data-mark="wrong"]').textContent).toBe('3x = 2')
    expect($(it, '[data-dt2-action="next-lesson"]').textContent).toContain('先讲这一步')
    // 改一改：接着上次写的
    await press($(it, '[data-dt2-action="work-edit"]'))
    expect(rows(it)).toEqual(['设 x² = 4', 'x² = 4', 'x = 2'])
  })

  it('手写板上没认的字，收起来、去看小测再回来都还在；交了就不留', async () => {
    const it = await page()
    const strokes = (): string | null => $(it, '[data-dt2-pad]').getAttribute('data-dt2-pad')
    await press($(it, '[data-dt2-hand="open"]'))
    await draw(it, [[10, 10], [40, 40]])
    await press($(it, '[data-dt2-hand="close"]'))
    expect(it.querySelector('[data-dt2-pad]')).toBeNull()
    await press($(it, '[data-dt2-hand="open"]'))
    expect(strokes()).toBe('1')
    await act(async () => { showTab('quiz') })
    expect(it.querySelector('[data-dt2-work]')).toBeNull()
    await act(async () => { showTab('work') })
    // 走的时候板子开着，回来也开着
    expect(strokes()).toBe('1')
    await press($(it, '[data-dt2-hand-by="flash"]'))
    await press($(it, '[data-dt2-action="work-send"]'))
    expect(posts.at(-1)!.path).toBe('/course/work')
    running = false
    work = { ...work, turns: [{ ...work.turns[0]!, review: { at, verdict: 'wrong', line: 1, say: '再看看。' } }] }
    await act(async () => { await loadCourse('a') })
    await press($(it, '[data-dt2-action="work-edit"]'))
    expect(it.querySelector('[data-dt2-pad]')).toBeNull()
  })

  it('简约模式不画导师：批改的话连头像那一格一起占，不挤成一窄条', async () => {
    work = { ...work, turns: [{ at, lines: ['x = 2'], review: { at, verdict: 'wrong', line: 1, say: '平方等于 4 的数有两个。' } }] }
    const wide = /(:is\([^)]*\) > div:first-child) \{ grid-column: 1 \/ span 2; \}/.exec(COURSE_STYLES)![1]!
    const it = await page()
    const said = (): HTMLElement => $(it, '[data-dt2-work-review] > div')
    expect(said().matches(wide)).toBe(false)
    try {
      await act(async () => { setPlain(true) })
      expect(said().matches(wide)).toBe(true)
    } finally { await act(async () => { setPlain(false) }) }
  })

  it('前面缺一块，先问要不要加一节；没答之前不催着往下走', async () => {
    work = { ...work, turns: [{ at, lines: [], stuck: true, review: { at, verdict: 'stuck', line: 0, say: '先想想。', before: { title: '因式分解', why: '不拆开解不出来' } } }] }
    const it = await page()
    expect(it.textContent).toContain('卡在第一步')
    expect(it.querySelector('[data-dt2-action="next-lesson"]')).toBeNull()
    await press($(it, '[data-dt2-action="bridge-no"]'))
    expect(posts.at(-1)).toMatchObject({ path: '/course/work/bridge', body: { yes: false } })
    $(it, '[data-dt2-action="next-lesson"]')
  })

  it('第 2 节早就备好了：导师每看完一次，就请他重写一次开头；同一次不重复请', async () => {
    const at2 = '2026-12-30T01:05:00.000Z'
    work = { ...work, turns: [{ at, lines: ['x = 2'], review: { at, verdict: 'wrong', line: 1, say: '还有一个。' } }] }
    stale = 'l2'
    await page()
    const asked = (): number => posts.filter(({ path }) => path === '/course/freshen').length
    const reload = (): Promise<void> => act(async () => { await loadCourse('a') })
    expect(asked()).toBe(1)
    running = true; await reload(); running = false; await reload()
    expect(asked()).toBe(1)
    work = { ...work, turns: [...work.turns, { at: at2, lines: ['x = ±2'], review: { at: at2, verdict: 'right', say: '对了。' } }] }
    await reload()
    expect(asked()).toBe(2)
  })

  it('小测成绩下面有一张卡；不做就回到小测，还能上下一节', async () => {
    const it = await render(<CourseBoard sessionId="a" onHome={() => {}} />)
    await act(async () => { await loadCourse('a'); await openLesson(getCourse().reply!.view!.lessons[0]!, 'quiz') })
    expect($(it, '[data-dt2-action="next-lesson"]').className).not.toContain('accent')
    await press($(it, '[data-dt2-action="open-work"]'))
    await press($(it, '[data-dt2-action="work-skip"]'))
    expect(it.querySelector('[data-dt2-work]')).toBeNull()
    expect($(it, '[data-dt2-action="next-lesson"]').className).toContain('accent')
  })
})

describe('打字和手写混着来', () => {
  it('认好的字插在光标那里；没认的先提醒；认不成说清楚，写的还在', async () => {
    const sent: string[] = []
    const it = await render(<AnswerRow hand placeholder="写回答" send="发" onSend={(text) => { sent.push(text) }} />)
    const box = $<HTMLTextAreaElement>(it, 'textarea')
    // 只用手写、一个字没打，也能点发送，点了提醒先认字
    await press($(it, '[data-dt2-hand="open"]'))
    await draw(it, [[10, 10], [40, 40]])
    await press($(it, 'button[type="submit"]'))
    expect($(it, '[data-dt2-hand-trouble]').dataset.dt2HandTrouble).toBe('left')
    await press($(it, '[data-dt2-hand="close"]'))
    expect($<HTMLButtonElement>(it, 'button[type="submit"]').disabled).toBe(true)
    await type(box, '因为，所以')
    box.setSelectionRange(2, 2)
    // 收起来再打开，刚才那一笔还在
    await press($(it, '[data-dt2-hand="open"]'))
    expect($(it, '[data-dt2-pad]').getAttribute('data-dt2-pad')).toBe('1')
    hand = { code: 'no-balance' }
    await press($(it, '[data-dt2-hand-by="flash"]'))
    expect(it.textContent).toContain('额度用完了')
    hand = { lines: ['x = 2'] }
    await press($(it, '[data-dt2-hand-by="flash"]'))
    expect(box.value).toBe('因为x = 2，所以')
    await key(box, 'Enter')
    expect(sent).toEqual(['因为x = 2，所以'])
  })

  it('不开手写的地方，和原来一样只有一行', async () => {
    const it = await render(<AnswerRow placeholder="写回答" send="发" onSend={() => {}} />)
    expect(it.firstElementChild!.tagName).toBe('FORM')
    expect(it.querySelector('[data-dt2-hand]')).toBeNull()
  })
})

it('笔迹：橡皮碰到线的中间也算；搬过来的字挪到左上角，太宽就缩小', () => {
  const line = strokeOf([{ x: 0, y: 0 }, { x: 100, y: 0 }])
  expect(rubbed([line], { x: 50, y: 6 })).toEqual([line])
  expect(rubbed([line], { x: 50, y: 30 })).toEqual([])
  const [moved] = brought([[{ x: 500, y: 300 }, { x: 1500, y: 300 }]], 548)
  expect(moved!.dots).toEqual([{ x: 24, y: 24 }, { x: 524, y: 24 }])
})
it('认好的几行：空着的那一步从那里开始，写了字的接在后面', () => {
  expect(placed(['a', '', 'c'], 1, ['x', 'y'])).toEqual({ lines: ['a', 'x', 'y', 'c'], at: 2 })
  expect(placed(['a', 'b'], 0, ['x'])).toEqual({ lines: ['a', 'x', 'b'], at: 1 })
})
