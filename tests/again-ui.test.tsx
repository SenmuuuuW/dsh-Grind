// @vitest-environment jsdom
/** 课程页上：重讲一节、回看以前那一遍、问一句要不要重排。真实组件配假的接口。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CourseBoard } from '../src/client/course/index.js'
import { getCourse, resetCourseForTests, showRoute } from '../src/client/course/state.js'
import { setLocale } from '../src/client/text.js'
import { courseView } from '../src/model/course/guide.js'
import type { Course, PlanLesson, Quiz } from '../src/model/course/types.js'
import { startedAgain, tellingsOf } from '../src/model/lecture/tellings.js'
import type { LectureView, Segment } from '../src/model/lecture/types.js'
import { LESSON_RULES, ROUTE_RULES } from '../src/model/rules.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const at = '2026-12-20T04:00:00.000Z'
const lesson = (id: string, title: string): PlanLesson => ({ id, kind: 'lesson', title, goal: '', points: ['要点一'], minutes: 8, day: 1 })
const part = (seq: number, title: string): Segment => ({ v: 1, id: `s${seq}`, sessionId: 'a--l1', seq, kind: 'lesson', title, steps: [{ say: '看这里', do: { type: 'write', id: 'n', text: `${title}的板书` } }], covers: [1], last: true, createdAt: at })
const LISTENED: LectureView = { lecture: { v: 1, sessionId: 'a--l1', topic: '极限', locale: 'zh', createdAt: at, finishedAt: at, heardTo: 1, cursor: { segmentId: 's1', step: 0 } }, segments: [part(1, '旧的讲法')] }
const DONE: Quiz = { v: 1, sessionId: 'a', lessonId: 'l1', no: 1, createdAt: at, answeredAt: at, answers: [1], questions: [{ question: '1 + 1 = ?', options: ['1', '2'], right: 1, why: '数一数' }] }

let course: Course
/** 第 1 节在这个编号下的全部记录。 */
let all: LectureView
let running: boolean
let prompted: boolean
let stale: string | undefined
let posts: { path: string; body: Record<string, unknown> }[]
let gets: string[]
const cleanup: (() => void)[] = []

beforeEach(() => {
  course = { v: 1, sessionId: 'a', kind: 'long', topic: '微积分', locale: 'zh', createdAt: at, basics: [], rounds: [{ id: 'r', askedAt: at, questions: [{ question: '？', options: ['一', '二'] }], answers: [null] }], lastLesson: 2, confirmedAt: at, startOn: '2026-12-20', plan: { rev: 1, note: '一步步来', by: 'tutor', lessons: [lesson('l1', '极限'), lesson('l2', '导数')] } }
  all = LISTENED; running = false; prompted = true; stale = undefined; posts = []; gets = []
  setLocale('zh'); resetCourseForTests(); localStorage.clear()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  HTMLCanvasElement.prototype.getContext = (() => null) as never
  Element.prototype.scrollTo = (() => {}) as never
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const { pathname, searchParams } = new URL(url, 'http://localhost')
    const reply = (body: object) => ({ ok: true, status: 200, json: async () => ({ ok: true, ...body }) })
    if (init?.method === 'POST') {
      const { sessionId: _, ...body } = JSON.parse(String(init.body)) as Record<string, unknown>
      const path = pathname.replace('/diagnostic-tutor/', '')
      posts.push({ path, body })
      if (path === 'course/lesson/again' && prompted) { all = { ...all, lecture: startedAgain(all.lecture, all.segments.at(-1)!.seq, LESSON_RULES, body.want as string | undefined) }; running = true }
      if (path === 'course/lesson/rest' && prompted) { all = { lecture: { ...all.lecture, rules: LESSON_RULES, renewed: 1 }, segments: all.segments.slice(0, 1) }; running = true }
      if (path === 'course/lesson/keep') all = { ...all, lecture: { ...all.lecture, kept: LESSON_RULES } }
      if (path === 'course/plan/keep') course = { ...course, plan: { ...course.plan!, rules: ROUTE_RULES } }
      if (path === 'course/freshen') { stale = undefined; running = true }
    }
    if (init?.method !== 'POST') gets.push(pathname.replace('/diagnostic-tutor/', ''))
    if (pathname.includes('/lecture')) { const no = searchParams.get('telling'); return reply({ view: tellingsOf(all).at(no === null ? -1 : Number(no) - 1) ?? null, tutorRunning: running }) }
    const tellings = tellingsOf(all)
    return reply({ view: courseView({ course, quizzes: [DONE], lectureOf: (id) => (id === 'l1' ? tellings.at(-1) : undefined), pastOf: (id) => (id === 'l1' ? tellings.slice(0, -1) : []) }), tutorRunning: running, ...(stale ? { stale } : {}), ...(init?.method === 'POST' ? { prompted } : {}) })
  })
})
// 同一用例换另一份课表前，先让上一块白板退订，免得两块板同时收到课程更新。
async function resetBoard(): Promise<void> {
  await act(async () => { while (cleanup.length) cleanup.pop()!() })
  resetCourseForTests()
}
afterEach(async () => { await resetBoard(); vi.unstubAllGlobals() })

async function board(): Promise<HTMLElement> {
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  cleanup.push(() => { root.unmount(); container.remove() })
  await act(async () => { root.render(<CourseBoard sessionId="a" onHome={() => {}} />) })
  return container
}
const $ = (from: HTMLElement, selector: string): HTMLElement => { const el = from.querySelector<HTMLElement>(selector); if (!el) throw new Error(`no ${selector} in ${from.textContent}`); return el }
const press = (el: HTMLElement): Promise<void> => act(async () => { el.click() })
const sent = (path: string): Record<string, unknown>[] => posts.filter((one) => one.path === path).map(({ body }) => body)
/** 摊开第 1 节，点「重讲这一节」。 */
async function panel(it: HTMLElement): Promise<void> {
  if (!it.querySelector('[data-dt2-detail="l1"]')) await press($(it, '[data-dt2-lesson="l1"]'))
  await press($(it, '[data-dt2-again="l1"]'))
}

describe('重讲这一节', () => {
  it('说清楚要花什么、留下什么；点一样就开始，回来看得到两遍', async () => {
    const it = await board()
    await panel(it)
    const box = $(it, '[data-dt2-again-in="l1"]')
    expect(box.textContent).toContain('这一节是按以前的讲法讲的')
    expect(box.textContent).toContain('要用掉差不多一节课的额度')
    expect(box.textContent).toContain('以前那一遍、小测和笔记都留着')
    await press($(box, '[data-dt2-again-way="换个例子讲"]'))
    expect(sent('course/lesson/again')).toEqual([{ lessonId: 'l1', want: '换个例子讲' }])
    // 直接到白板上等新的一遍，不是旧的板书
    expect($(it, '[data-dt2-wb-phase]').dataset.dt2WbPhase).toBe('empty')
    expect(it.textContent).not.toContain('旧的讲法')

    await act(async () => { showRoute() })
    const detail = $(it, '[data-dt2-detail="l1"]')
    expect(detail.textContent).toContain('正在重讲，还没开始听')
    expect($(detail, '[data-dt2-open="l1:board"]').textContent).toBe('去听重讲')
    expect($(detail, '[data-dt2-open="l1:quiz"]').textContent).toBe('看答题')
    // 上过的课不退回去，下一节还是下一节
    expect(detail.dataset.state).toBe('done')
    expect($(it, '.dt2-route-head .dt2-btn-accent').textContent).toContain('导数')
    // 还没新的可看，知识点跳回去看的是以前那一遍
    await press($(detail, '[data-dt2-part="s1"]'))
    expect(getCourse()).toMatchObject({ lesson: 'l1', telling: 1, part: 's1' })
  })

  it('以前那一遍能原样回看，不能提问，也不改真的进度', async () => {
    all = { lecture: startedAgain(all.lecture, 1, LESSON_RULES, undefined), segments: [...all.segments, part(2, '新的讲法')] }
    const it = await board()
    if (!it.querySelector('[data-dt2-detail="l1"]')) await press($(it, '[data-dt2-lesson="l1"]'))
    await press($(it, '[data-dt2-past="1"]'))
    expect($(it, '.dt2-past-bar').textContent).toContain('以前讲的第 1 遍，12月20日听的。只能回看，不能提问。')
    expect(it.textContent).toContain('旧的讲法')
    expect(it.textContent).not.toContain('新的讲法')
    expect(it.querySelector('[data-dt2-wb-act="interrupt"], [data-dt2-wb-act="circle"]')).toBeNull()
    expect($(it, '[data-dt2-wb-end]').textContent).toContain('第 1 遍就讲到这里')
    await press($(it, '[data-dt2-wb-act="replay"]'))
    expect(posts.filter(({ path }) => path.startsWith('lecture/'))).toEqual([])
    await press($(it, '[data-dt2-action="this-telling"]'))
    expect(getCourse()).toMatchObject({ lesson: 'l1', tab: 'board', telling: null })
    expect(it.querySelector('.dt2-past-bar')).toBeNull()
  })

  it('导师在忙就先点不了；没叫到导师就留在原地说一声', async () => {
    running = true
    const it = await board()
    await panel(it)
    expect(($(it, '[data-dt2-again-way=""]') as HTMLButtonElement).disabled).toBe(true)
    expect($(it, '[data-dt2-again-in="l1"]').textContent).toContain('导师正在忙')

    running = false; prompted = false
    await resetBoard()
    expect(it.isConnected).toBe(false)
    const other = await board()
    await panel(other)
    await press($(other, '[data-dt2-again-way=""]'))
    expect($(other, '[data-dt2-again-in="l1"] [role="alert"]').textContent).toContain('没能叫到导师，什么都没变')
    expect(getCourse().lesson).toBeNull()
  })

  it('没听过的不能重讲；现在的讲法讲的，不说它旧', async () => {
    all = { ...all, lecture: { ...all.lecture, rules: LESSON_RULES } }
    const it = await board()
    if (!it.querySelector('[data-dt2-detail="l2"]')) await press($(it, '[data-dt2-lesson="l2"]'))
    expect(it.querySelector('[data-dt2-again="l2"]')).toBeNull()
    await panel(it)
    expect($(it, '[data-dt2-again-in="l1"]').textContent).not.toContain('以前的讲法')
    expect($(it, '[data-dt2-again-way=""]').textContent).toBe('再讲一遍')
  })
})

describe('路线是照旧办法排的', () => {
  it('问一句，点头才重排；说不用就不再问，再去换提前备好的开头', async () => {
    stale = 'l2'
    const it = await board()
    expect($(it, '[data-dt2-old-route]').textContent).toContain('上过的不动')
    // 说不定要重排，先不急着重备
    expect(sent('course/freshen')).toEqual([])
    await press($(it, '[data-dt2-action="keep-plan"]'))
    expect(it.querySelector('[data-dt2-old-route]')).toBeNull()
    expect(sent('course/plan/ask')).toEqual([])
    expect(sent('course/freshen')).toHaveLength(1)
  })
  it('点了重排，把话说给导师', async () => {
    const it = await board()
    await press($(it, '[data-dt2-action="renew-plan"]'))
    expect(String(sent('course/plan/ask')[0]!.request)).toContain('上过的不动')
  })
  it('新排的路线不问；都上过了也不问', async () => {
    course = { ...course, plan: { ...course.plan!, rules: ROUTE_RULES } }
    expect((await board()).querySelector('[data-dt2-old-route]')).toBeNull()
    course = { ...course, plan: { ...course.plan!, rules: undefined, lessons: [lesson('l1', '极限')] } }
    await resetBoard()
    expect((await board()).querySelector('[data-dt2-old-route]')).toBeNull()
  })
})

describe('上到一半，讲课的办法改进了', () => {
  const HALF = (last: boolean): LectureView => ({ lecture: { ...LISTENED.lecture, finishedAt: undefined }, segments: last ? [{ ...part(1, '旧的讲法'), steps: [{ say: '一' }, { say: '二' }] }] : [{ ...part(1, '旧的讲法'), last: undefined }, part(2, '没听的')] })
  it('在「接着上」下面问一句；点了换后面的，就回白板从停下的地方接着听', async () => {
    all = HALF(false)
    const it = await board()
    const box = $(it, '[data-dt2-half="l1"]')
    expect(box.textContent).toContain('第 1 节你听到第 1 段')
    expect(box.textContent).toContain('还没上的课会自动用上')
    await press($(box, '[data-dt2-action="renew-rest"]'))
    expect(sent('course/lesson/rest')).toEqual([{ lessonId: 'l1' }])
    expect(getCourse()).toMatchObject({ lesson: 'l1', tab: 'board', telling: null })
    expect(it.textContent).toContain('旧的讲法')
    await act(async () => { showRoute() })
    expect(it.querySelector('[data-dt2-half]')).toBeNull()
  })
  it('从头讲、照旧接着上；说了照旧就不再问，「重讲这一节」里还能换', async () => {
    all = HALF(false)
    const it = await board()
    await press($(it, '[data-dt2-action="keep-lesson"]'))
    expect(it.querySelector('[data-dt2-half]')).toBeNull()
    await panel(it)
    expect($(it, '[data-dt2-again-rest]').textContent).toBe('只换后面没听的，前 1 段留着')

    all = HALF(false); await resetBoard()
    const other = await board()
    await press($(other, '[data-dt2-action="renew-all"]'))
    expect(sent('course/lesson/again')).toEqual([{ lessonId: 'l1' }])
  })
  it('只剩最后一段：没有后面可换；导师在忙先点不了；没叫到导师说一声', async () => {
    all = HALF(true); running = true
    const it = await board()
    expect(it.querySelector('[data-dt2-action="renew-rest"]')).toBeNull()
    expect(($(it, '[data-dt2-action="renew-all"]') as HTMLButtonElement).disabled).toBe(true)
    expect($(it, '[data-dt2-half]').textContent).toContain('导师正在忙')

    all = HALF(false); running = false; prompted = false; await resetBoard()
    const other = await board()
    await press($(other, '[data-dt2-action="renew-rest"]'))
    expect($(other, '[data-dt2-half] [role="status"]').textContent).toContain('没能叫到导师，什么都没变')
    expect(getCourse().lesson).toBeNull()
  })
  it('直接进了白板也看得到：点了换后面的，说一声正在写，人还在白板上', async () => {
    all = HALF(false)
    const it = await board()
    await press($(it, '[data-dt2-lesson="l1"]')); await press($(it, '[data-dt2-open="l1:board"]'))
    const bar = $(it, '[data-dt2-half-bar="l1"]')
    expect(bar.textContent).toContain('后面没听的可以换成新讲法')
    const reads = (): number => gets.filter((path) => path === 'lecture/state').length
    const before = reads()
    await press($(bar, '[data-dt2-action="renew-rest"]'))
    expect(it.querySelector('[data-dt2-half-bar]')).toBeNull()
    expect($(it, '[data-dt2-renewing]').textContent).toContain('先接着听')
    expect(it.textContent).toContain('旧的讲法')
    // 白板马上重读，不会再放作废的那几段
    expect(reads()).toBeGreaterThan(before)
  })
  it('白板上说照旧，没存成要说一声，那条还留着', async () => {
    all = HALF(false)
    const it = await board()
    await press($(it, '[data-dt2-lesson="l1"]')); await press($(it, '[data-dt2-open="l1:board"]'))
    const real = globalThis.fetch
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => (url.includes('/lesson/keep') ? { ok: false, status: 500, json: async () => ({ ok: false, error: { code: 'internal' } }) } : real(url, init)))
    await press($(it, '[data-dt2-half-bar] [data-dt2-action="keep-lesson"]'))
    expect($(it, '[data-dt2-half-bar] [role="status"]').textContent).toBe('没有成功，请再试一次。')
  })
  it('白板上说照旧就收起来；只剩最后一段的不打扰', async () => {
    all = HALF(false)
    const it = await board()
    await press($(it, '[data-dt2-lesson="l1"]')); await press($(it, '[data-dt2-open="l1:board"]'))
    await press($(it, '[data-dt2-half-bar] [data-dt2-action="keep-lesson"]'))
    expect(it.querySelector('[data-dt2-half-bar]')).toBeNull()
    expect(getCourse().lesson).toBe('l1')

    all = HALF(true); await resetBoard()
    const other = await board()
    await press($(other, '[data-dt2-lesson="l1"]')); await press($(other, '[data-dt2-open="l1:board"]'))
    expect(other.querySelector('[data-dt2-half-bar]')).toBeNull()
  })
  it('现在的讲法讲的、听完了的，都不问', async () => {
    expect((await board()).querySelector('[data-dt2-half]')).toBeNull()
    all = HALF(false); all = { ...all, lecture: { ...all.lecture, rules: LESSON_RULES } }; await resetBoard()
    expect((await board()).querySelector('[data-dt2-half]')).toBeNull()
  })
})
