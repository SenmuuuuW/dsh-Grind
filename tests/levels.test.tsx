// @vitest-environment jsdom
/** 三层怎么进、怎么回：主页 › 课程页 › 某一节。整个主面板配假的宿主和接口，按学习者点的顺序走。 */
import type { ReactElement } from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { getCourse, resetCourseForTests } from '../src/client/course/state.js'
import { TutorMainPanel } from '../src/client/layout/index.js'
import { bindStudyHost, getStudy, resetStudyForTests, showBoard } from '../src/client/study/state.js'
import { StudyBoard } from '../src/client/study/study-board.js'
import { setLocale } from '../src/client/text.js'
import { courseView } from '../src/model/course/guide.js'
import type { Course, Quiz } from '../src/model/course/types.js'
import type { LectureView } from '../src/model/lecture/types.js'
import type { StudyTopic } from '../src/model/study.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const at = '2026-12-24T10:00:00.000Z'
const plan = (id: string, title: string, day: number) => ({ id, kind: 'lesson' as const, title, goal: `会${title}`, points: ['要点'], minutes: 20, day })
/** 第 1 节听到一半，宿主端记着开的就是它。 */
const COURSE: Course = {
  v: 1, sessionId: 'a', kind: 'long', topic: '线性代数', locale: 'zh', createdAt: at, basics: [], rounds: [{ id: 'r', askedAt: at, questions: [], answers: [], answeredAt: at }], lastLesson: 3, confirmedAt: at, startOn: '2026-12-24', open: 'l1',
  plan: { rev: 1, note: '先直觉后计算', by: 'tutor', lessons: [plan('l1', '向量', 1), plan('l2', '矩阵', 2), plan('l3', '消元', 3)] },
}
let LECTURE = { lecture: { v: 1, sessionId: 'a.l1', topic: '向量', locale: 'zh', createdAt: at, cursor: { segmentId: 's1', step: 0 } }, segments: [{ v: 1, id: 's1', seq: 1, kind: 'lesson', title: '箭头', createdAt: at, steps: [{ say: '看这个箭头。', do: [] }, { say: '它有方向。', do: [] }] }] } as unknown as LectureView
let QUIZZES: Quiz[] = []
/** 第 1 节的小测，答了几题。 */
const quiz = (answers: (number | null)[]): Quiz => ({ v: 1, sessionId: 'a', lessonId: 'l1', no: 1, createdAt: at, answers, questions: ['一', '二'].map((question) => ({ question, options: ['对', '错'], right: 0, why: '因为' })) })
const view = () => courseView({ course: COURSE, quizzes: QUIZZES, lectureOf: (key) => (key.endsWith('l1') ? LECTURE : undefined) })
const base = { background: '', locale: 'zh' as const, lastAt: at, teach: null, review: null }
let TOPICS: StudyTopic[] = [
  { ...base, sessionId: 'b', title: '光合作用', mode: 'teach', teach: { ready: true, finished: true }, course: null },
  { ...base, sessionId: 'a', title: '线性代数', mode: 'course', course: { kind: 'long', phase: 'learning', total: 3, done: 0, next: { no: 1, title: '向量', started: true } } },
]

const [FRESH, SHELF] = [LECTURE, TOPICS]

let slow: Promise<void> | undefined
let posts: { path: string; body: Record<string, unknown> }[]
const cleanup: (() => void)[] = []
beforeEach(() => {
  posts = []; LECTURE = FRESH; TOPICS = SHELF; QUIZZES = []; slow = undefined
  setLocale('zh'); resetStudyForTests(); resetCourseForTests(); localStorage.clear()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  HTMLCanvasElement.prototype.getContext = (() => null) as never
  Element.prototype.scrollTo = () => {}
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const { pathname, searchParams } = new URL(url, 'http://localhost')
    const path = pathname.replace('/diagnostic-tutor/', '')
    const send = (body: object) => ({ ok: true, status: 200, json: async () => ({ ok: true, ...body }) })
    const body = init?.method === 'POST' ? JSON.parse(String(init.body)) as Record<string, unknown> : {}
    if (init?.method === 'POST') posts.push({ path, body })
    if (path === 'study/topics') return send({ topics: TOPICS })
    if (path === 'study/topic' || path === 'study/open') return send({ topic: TOPICS.find(({ sessionId }) => sessionId === (searchParams.get('sessionId') ?? body.sessionId)) ?? null })
    if (path === 'study/activity') return send({ days: [], firstAt: null })
    if (path === 'study/recall') return send({ today: '2026-12-24', cards: [], coming: [] })
    if (path === 'course/notes') return send({ notes: [], markdown: '' })
    if (path.startsWith('course/')) await slow
    if (path.startsWith('course/')) return send({ view: view(), tutorRunning: false })
    if (path.startsWith('lecture/')) return send({ view: LECTURE, tutorRunning: false })
    return send({ view: null })
  })
  let current = 'b'
  let spot = { key: current }
  open = (id) => { if (id !== current) spot = { key: id }; current = id; for (const listener of listeners) listener() }
  const listeners = new Set<() => void>()
  session = { getSnapshot: () => spot, subscribe: (listener) => { listeners.add(listener); return () => { listeners.delete(listener) } } }
  cleanup.push(bindStudyHost({ currentSession: () => current, isBlank: () => false, canOpen: () => true, openSession: open, ready: async () => {}, newSession: async () => 'fresh', showPanel: () => {} }))
})
let open: (sessionId: string) => void
let session: { getSnapshot(): { key: string }; subscribe(listener: () => void): () => void }
afterEach(async () => { await act(async () => { while (cleanup.length) cleanup.pop()!() }); vi.unstubAllGlobals() })

async function panel(): Promise<HTMLElement> {
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  cleanup.push(() => { root.unmount(); container.remove() })
  const slot = (name: string): ReactElement => (name === 'dtutor.board' ? <StudyBoard sessionId={session.getSnapshot().key} variant="embedded" /> : <i>{name}</i>)
  await act(async () => { root.render(<TutorMainPanel window={{ ...session, hold: () => undefined }} renderSlot={slot as never} SessionProvider={(({ children }: { children: ReactElement }) => children) as never} />) })
  return container
}
const find = (from: HTMLElement, selector: string): HTMLElement => { const el = from.querySelector<HTMLElement>(selector); if (!el) throw new Error(`no ${selector} in ${from.textContent}`); return el }
const press = (from: HTMLElement, selector: string): Promise<void> => act(async () => { find(from, selector).click(); await new Promise((resolve) => setTimeout(resolve, 0)) })
/** 现在在哪一层，照顶栏写的念出来。 */
const where = (from: HTMLElement): string => (from.querySelector('.dt2-bar') ? [...from.querySelectorAll('.dt2-crumb, .dt2-bar-title')].map((el) => el.textContent).join(' › ') : '主页')

describe('主页 › 课程页 › 某一节', () => {
  it('从书架点一门课：到它的课程页，不会直接掉进上次没上完的那一节', async () => {
    const it = await panel()
    await press(it, '.dt2-shelf [data-dt2-topic="a"]')
    expect(where(it)).toBe('主页 › 线性代数')
    expect(find(it, '.dt2-route h1').textContent).toBe('线性代数')
    expect(it.querySelector('[data-dt2-wb-root]')).toBeNull()
    // 只是看课程页，没有替学习者开课
    expect(posts.map(({ path }) => path)).toEqual(['study/open'])
  })

  it('书架改名后课程页和顶栏同名，清空后恢复课程原名', async () => {
    TOPICS = SHELF.map((topic) => topic.sessionId === 'a' ? { ...topic, original: topic.title, title: '考研线代' } : topic)
    const it = await panel()
    await press(it, '.dt2-shelf [data-dt2-topic="a"]')
    expect(where(it)).toBe('主页 › 考研线代')
    expect(find(it, '.dt2-route-head h1').textContent).toBe('考研线代')
    expect(getCourse().reply?.view?.course.topic).toBe('线性代数')

    TOPICS = SHELF
    await press(it, '[data-dt2-action="home"]')
    await press(it, '.dt2-shelf [data-dt2-topic="a"]')
    expect(find(it, '.dt2-route-head h1').textContent).toBe('线性代数')
  })

  it('写着「接着上」的按钮直接进那一节；箭头一层一层回，点「主页」一下回到主页', async () => {
    const it = await panel()
    expect(find(it, '.dt2-resume').textContent).toContain('正在上第 1 节「向量」')
    await press(it, '[data-dt2-action="resume"]')
    expect(where(it)).toBe('主页 › 线性代数 › 第 1 节 · 向量')
    expect(it.querySelector('[data-dt2-wb-root]')).not.toBeNull()
    await press(it, '[data-dt2-action="route"]')
    expect(where(it)).toBe('主页 › 线性代数')
    await press(it, '[data-dt2-action="home"]')
    expect(where(it)).toBe('主页')
    await press(it, '[data-dt2-action="resume"]')
    await press(it, '[data-dt2-crumb="home"]')
    expect(where(it)).toBe('主页')
    expect(getStudy().place).toBe('home')
  })

  it('讲完了还没小测：主页写清楚是去做小测，点了就到小测', async () => {
    const lecture = LECTURE.lecture
    LECTURE = { ...LECTURE, lecture: { ...lecture, finishedAt: at } }
    TOPICS = TOPICS.map((topic) => (topic.course ? { ...topic, course: { ...topic.course, next: { ...topic.course.next!, taught: true } } } : topic))
    const it = await panel()
    expect(find(it, '.dt2-resume').textContent).toContain('第 1 节「向量」讲完了，还没小测')
    expect(find(it, '[data-dt2-action="resume"]').textContent).toBe('去做小测')
    await press(it, '[data-dt2-action="resume"]')
    expect(where(it)).toBe('主页 › 线性代数 › 第 1 节 · 向量')
    expect(getCourse().tab).toBe('quiz')
  })

  it('小测做到一半回主页：主页说得出做了几题；主页、课程页、从对话回来，都接着做那份小测', async () => {
    QUIZZES = [quiz([0])]
    TOPICS = TOPICS.map((topic) => (topic.course ? { ...topic, course: { ...topic.course, next: { ...topic.course.next!, quiz: { answered: 1, total: 2 } } } } : topic))
    const it = await panel()
    expect(find(it, '.dt2-resume').textContent).toContain('第 1 节的小测做了 1/2 题')
    expect(find(it, '[data-dt2-action="resume"]').textContent).toBe('接着做小测')
    await press(it, '[data-dt2-action="resume"]')
    expect(find(it, '[data-dt2-quiz-item]').dataset.dt2QuizItem).toBe('1')
    await press(it, '[data-dt2-action="route"]')
    expect(find(it, '.dt2-route-head [data-dt2-open]').textContent).toContain('接着做小测')
    // 课还没听完，也能回去听
    expect(find(it, '[data-dt2-detail="l1"] [data-dt2-open="l1:board"]').textContent).toBe('接着听课')
    await press(it, '.dt2-route-head [data-dt2-open]')
    expect(getCourse().tab).toBe('quiz')
  })

  it('导师提前把题出好了，课还没听完：不会被带去做题', async () => {
    QUIZZES = [quiz([])]
    open('a')
    const it = await panel()
    await act(async () => { showBoard('course'); await new Promise((resolve) => setTimeout(resolve, 0)) })
    expect(getCourse()).toMatchObject({ lesson: 'l1', tab: 'board' })
    await press(it, '[data-dt2-action="route"]')
    expect(find(it, '.dt2-route-head [data-dt2-open]').dataset.dt2Open).toBe('l1:board')
  })

  it('题先做完了，课还没听完：结果页带回去听完，不说成上完了', async () => {
    QUIZZES = [quiz([0, 1])]
    const it = await panel()
    await press(it, '[data-dt2-action="resume"]')
    await press(it, '[data-dt2-mode="quiz"]')
    expect(find(it, '[data-dt2-quiz-result]').dataset.dt2QuizResult).toBe('1/2')
    expect(find(it, '[data-dt2-action="hear-rest"]').textContent).toBe('把这一节听完')
    await press(it, '[data-dt2-action="hear-rest"]')
    expect(it.querySelector('[data-dt2-wb-root]')).not.toBeNull()
  })

  it('读得慢的时候说一声正在打开，不会一片空白', async () => {
    const it = await panel()
    let go = (): void => {}
    slow = new Promise((resolve) => { go = resolve })
    await press(it, '[data-dt2-action="resume"]')
    expect(find(it, '.dt2-opening').textContent).toBe('正在打开…')
    await act(async () => { go(); await new Promise((resolve) => setTimeout(resolve, 10)) })
    expect(it.querySelector('.dt2-opening')).toBeNull()
    expect(where(it)).toBe('主页 › 线性代数 › 第 1 节 · 向量')
  })

  it('回到讲了一半的白板：中间不会闪一下「导师停下了」', async () => {
    const it = await panel()
    // 一闪而过的也要抓到：看每次加进来的是什么，不看最后剩下什么
    const seen = new Set<string>()
    const note = (records: MutationRecord[]): void => {
      for (const node of records.flatMap(({ addedNodes }) => [...addedNodes])) {
        if (!(node instanceof HTMLElement)) continue
        for (const el of [node, ...node.querySelectorAll<HTMLElement>('*')]) seen.add(el.dataset.dt2WbAct ?? el.className)
      }
    }
    const watch = new MutationObserver(note)
    watch.observe(it, { childList: true, subtree: true })
    await press(it, '[data-dt2-action="resume"]')
    await act(async () => { await new Promise((resolve) => setTimeout(resolve, 20)) })
    note(watch.takeRecords())
    watch.disconnect()
    expect(seen).toContain('dt2-wb-board')
    expect(seen).not.toContain('call-again')
  })

  it('停在主页等排课：排好了主页自己就变', async () => {
    const plain = TOPICS
    const phase = (now: 'planning' | 'draft'): StudyTopic[] => plain.map((topic) => (topic.course ? { ...topic, course: { ...topic.course, phase: now } } : topic))
    TOPICS = phase('planning')
    vi.useFakeTimers()
    try {
      const it = await panel()
      await act(async () => { await vi.advanceTimersByTimeAsync(10) })
      expect(find(it, '.dt2-resume').textContent).toContain('导师正在排课')
      TOPICS = phase('draft')
      await act(async () => { await vi.advanceTimersByTimeAsync(4100) })
      expect(find(it, '.dt2-resume').textContent).toContain('课排好了')
      expect(vi.getTimerCount()).toBeLessThan(3)
    } finally { vi.useRealTimers() }
  })

  it('刚从某一节回到主页，再点这门课，还是先到课程页', async () => {
    const it = await panel()
    await press(it, '[data-dt2-action="resume"]')
    await press(it, '[data-dt2-crumb="home"]')
    await press(it, '.dt2-resume-open')
    expect(where(it)).toBe('主页 › 线性代数')
    expect(getCourse().lesson).toBeNull()
  })

  it('小抄也是课程页下面的一层', async () => {
    const it = await panel()
    await press(it, '.dt2-shelf [data-dt2-topic="a"]')
    await press(it, '[data-dt2-action="notes"]')
    expect(where(it)).toBe('主页 › 线性代数 › 小抄')
    await press(it, '[data-dt2-crumb="route"]')
    expect(where(it)).toBe('主页 › 线性代数')
  })

  it('重开 DSH 后从对话点「回到白板」：不是从主页进的，直接回到没上完的那一节', async () => {
    open('a')
    const it = await panel()
    await act(async () => { showBoard('course'); await new Promise((resolve) => setTimeout(resolve, 0)) })
    expect(where(it)).toBe('主页 › 线性代数 › 第 1 节 · 向量')
  })

  it('在目录里回看一节，回来还是目录，还停在那一站；上的是该上的那一节，就让课程页自己指下一节', async () => {
    const it = await panel()
    await press(it, '.dt2-shelf [data-dt2-topic="a"]')
    await press(it, '[data-dt2-lesson="l2"]')
    expect(find(it, '[data-dt2-detail]').dataset.dt2Detail).toBe('l2')
    await press(it, '[data-dt2-open="l2:board"]')
    expect(where(it)).toBe('主页 › 线性代数 › 第 2 节 · 矩阵')
    await press(it, '[data-dt2-action="route"]')
    expect(find(it, '[data-dt2-detail]').dataset.dt2Detail).toBe('l2')
    await press(it, '[data-dt2-view="list"]')
    await press(it, '[data-dt2-open="l1:board"]')
    expect(getCourse().picked).toBeNull()
    await press(it, '[data-dt2-action="route"]')
    expect(find(it, '[data-dt2-view="list"]').getAttribute('aria-pressed')).toBe('true')
  })

  it('以前的白板课没有课程页，点了就是它自己；学完的不拿来当「接着上次」，但都还在书架上', async () => {
    const it = await panel()
    expect(find(it, '.dt2-resume').dataset.dt2Latest).toBe('a')
    expect([...it.querySelectorAll<HTMLElement>('.dt2-shelf [data-dt2-topic]')].map((el) => el.dataset.dt2Topic).sort()).toEqual(['a', 'b'])
    await press(it, '.dt2-shelf [data-dt2-topic="b"]')
    expect(where(it)).toBe('主页 › 光合作用')
  })
})
