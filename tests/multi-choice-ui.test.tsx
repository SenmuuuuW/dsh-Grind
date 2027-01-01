// @vitest-environment jsdom
/** 多选题的界面：点选项和按字母都只是勾上，点「确定」才交；答完看得出漏了哪项。真实组件配假的接口。 */
import type { ReactElement } from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { CourseBoard } from '../src/client/course/index.js'
import { getCourse, openLesson, resetCourseForTests, showRoute } from '../src/client/course/state.js'
import { RecallPage } from '../src/client/study/recall.js'
import { orderFor, resetRecallForTests, startRecall } from '../src/client/study/recall-state.js'
import { resetStudyForTests } from '../src/client/study/state.js'
import { setLocale } from '../src/client/text.js'
import { courseView } from '../src/model/course/guide.js'
import type { Course, Quiz } from '../src/model/course/types.js'
import type { RecallCard } from '../src/model/recall.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const at = '2026-12-24T01:00:00.000Z'
const COURSE: Course = {
  v: 1, sessionId: 'a', kind: 'review', topic: '罗尔定理', locale: 'zh', createdAt: at, basics: [], rounds: [{ id: 'r', askedAt: at, questions: [], answers: [], answeredAt: at }], lastLesson: 1, confirmedAt: at, startOn: '2026-12-24', open: 'l1',
  plan: { rev: 1, note: '', by: 'tutor', lessons: [{ id: 'l1', kind: 'test', title: '模拟考', goal: '会用', points: ['要点'], minutes: 20, day: 1 }] },
}
const OPTIONS = ['连续', '可导', '单调', '两端相等']
const RIGHT = [0, 1, 3]
const quiz = (): Quiz => ({ v: 1, sessionId: 'a', lessonId: 'l1', no: 1, createdAt: at, answers: [], questions: [
  { question: '要哪几个条件？', options: OPTIONS, right: RIGHT, why: '单调就不会相等。' }, { question: '1 + 1 = ?', options: ['1', '2'], right: 1, why: '数一数' },
] })

let quizzes: Quiz[]
let posts: { path: string; body: Record<string, unknown> }[]
let broken: boolean
const cleanup: (() => void)[] = []
beforeEach(() => {
  quizzes = [quiz()]; posts = []; broken = false
  setLocale('zh'); resetCourseForTests(); resetStudyForTests(); resetRecallForTests(); localStorage.clear()
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  HTMLCanvasElement.prototype.getContext = (() => null) as never
  Element.prototype.scrollTo = () => {}
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = new URL(url, 'http://localhost').pathname.replace('/diagnostic-tutor/', '')
    const send = (status: number, body: object) => ({ ok: status < 400, status, json: async () => body })
    if (init?.method === 'POST') {
      if (broken) return send(500, { ok: false, error: { code: 'internal' } })
      posts.push({ path, body: JSON.parse(String(init.body)) as Record<string, unknown> })
      if (path === 'course/quiz/answer') quizzes = quizzes.map((one) => ({ ...one, answers: [...one.answers, posts.at(-1)!.body.choice as Quiz['answers'][number]] }))
      if (path === 'study/recall') return send(200, { ok: true, right: RIGHT, why: '单调就不会相等。', correct: false, due: '2026-12-25' })
    }
    return send(200, { ok: true, view: courseView({ course: COURSE, quizzes, lectureOf: () => undefined }), tutorRunning: false })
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
const $ = (from: HTMLElement, selector: string): HTMLElement => { const el = from.querySelector<HTMLElement>(selector); if (!el) throw new Error(`no ${selector} in ${from.textContent}`); return el }
const press = (el: HTMLElement): Promise<void> => act(async () => { el.click() })
const key = (name: string): Promise<void> => act(async () => { document.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })) })
const options = (from: HTMLElement): HTMLElement[] => [...from.querySelectorAll<HTMLElement>('.dt2-choice')]
const ticked = (from: HTMLElement): number[] => options(from).flatMap((one, i) => (one.getAttribute('aria-pressed') === 'true' ? [i] : []))
const confirm = (from: HTMLElement): HTMLButtonElement => $(from, '[data-dt2-action="confirm-picks"]') as HTMLButtonElement
async function board(): Promise<HTMLElement> {
  const it = await render(<CourseBoard sessionId="a" onHome={() => {}} />)
  await act(async () => { await openLesson(getCourse().reply!.view!.lessons[0]!, 'quiz') })
  posts = []
  return it
}

describe('小测里的多选题', () => {
  it('写明能多选；点选项只是勾上，能取消，点「确定」才交；漏了哪项看得出来', async () => {
    const it = await board()
    expect(it.textContent).toContain('可以选多个')
    expect(confirm(it).disabled).toBe(true)
    for (const i of [3, 2, 0, 2]) await press(options(it)[i]!)
    expect(ticked(it)).toEqual([0, 3])
    expect(posts).toEqual([])
    await press(confirm(it))
    expect(posts).toMatchObject([{ path: 'course/quiz/answer', body: { index: 0, choice: [0, 3] } }])
    expect(options(it).map((one) => one.dataset.mark)).toEqual(['right', 'right', 'rest', 'right'])
    expect(options(it).map((one) => one.textContent!.includes('漏选了'))).toEqual([false, true, false, false])
    expect($(it, '.dt2-verdict').dataset.right).toBe('false')
    expect($(it, '.dt2-verdict-title').textContent).toBe('没选全')
  })

  it('键盘字母是勾选，回车才交；没勾时回车不动；停在按钮上的回车不抢', async () => {
    const it = await board()
    await key('Enter')
    for (const name of ['a', 'B', '3', 'd', 'c']) await key(name)
    expect(ticked(it)).toEqual([0, 1, 3])
    expect(posts).toEqual([])
    await act(async () => { options(it)[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })) })
    expect(posts).toEqual([])
    await key('Enter')
    expect(posts).toMatchObject([{ body: { choice: RIGHT } }])
    expect($(it, '.dt2-verdict').dataset.right).toBe('true')
  })

  it('没交成功，勾好的还在；说不准照旧能点', async () => {
    const it = await board()
    await press(options(it)[1]!)
    broken = true
    await press(confirm(it))
    expect(ticked(it)).toEqual([1])
    expect($(it, '[role="alert"]').textContent).not.toBe('')
    broken = false
    await press($(it, '[data-dt2-action="unsure"]'))
    expect(posts).toMatchObject([{ body: { choice: null } }])
    expect(it.textContent).not.toContain('漏选了')
  })

  it('单选题一点就交，没有「确定」；结果页和错题列表写全选了哪几项、对的是哪几项', async () => {
    const it = await board()
    await press(options(it)[2]!)
    await press(options(it)[0]!)
    await press(confirm(it))
    expect($(it, '.dt2-verdict-title').textContent).toBe('不对')
    await press($(it, '[data-dt2-action="next-question"]'))
    expect(it.querySelector('[data-dt2-action="confirm-picks"]')).toBeNull()
    expect(it.textContent).not.toContain('可以选多个')
    await press(options(it)[1]!)
    expect(posts.at(-1)!.body.choice).toBe(1)
    await press($(it, '[data-dt2-action="next-question"]'))
    expect($(it, '[data-dt2-quiz-result]').dataset.dt2QuizResult).toBe('1/2')
    for (const text of ['连续；单调', '连续；可导；两端相等']) expect($(it, '.dt2-cq-result').textContent).toContain(text)
    await act(async () => { showRoute() })
    expect($(it, '[data-dt2-missed="1"]').textContent).toContain('连续；可导；两端相等')
  })
})

describe('每天回顾里的多选题', () => {
  it('选项换过顺序：交上去的是原来的序号，判的还是同一项；没答对的再来一次也能多选', async () => {
    const card: RecallCard = { id: 'q1', sessionId: 'a', lessonId: 'l1', topic: '罗尔定理', lesson: '模拟考', question: '要哪几个条件？', options: OPTIONS, multi: true }
    resetRecallForTests({ view: { today: '2026-12-25', cards: [card], coming: [] } })
    const order = orderFor('2026-12-25q1', 4)
    expect(order).not.toEqual([0, 1, 2, 3])
    startRecall([card])
    const it = await render(<RecallPage openable={() => true} />)
    expect(options(it).map((one) => one.textContent!.slice(1))).toEqual(order.map((i) => OPTIONS[i]))
    for (const i of [3, 0]) await press(options(it)[order.indexOf(i)]!)
    expect(posts).toEqual([])
    await press(confirm(it))
    expect(posts).toMatchObject([{ path: 'study/recall', body: { id: 'q1', choice: [0, 3] } }])
    expect(options(it).map((one, i) => [order[i], one.dataset.mark])).toEqual(order.map((i) => [i, RIGHT.includes(i) ? 'right' : 'rest']))
    expect(options(it)[order.indexOf(1)]!.textContent).toContain('漏选了')
    await press($(it, '[data-dt2-action="next-question"]'))
    expect(ticked(it)).toEqual([])
    const again = options(it).map((one) => OPTIONS.indexOf(one.textContent!.slice(1)))
    for (const i of RIGHT) await press(options(it)[again.indexOf(i)]!)
    await press(confirm(it))
    expect($(it, '.dt2-verdict').dataset.right).toBe('true')
  })
})
