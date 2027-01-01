// @vitest-environment jsdom
/** 「白板记得你哪里没懂」：从白板的记录里整理出来，下课摆成一张清单；考不考由学习者定；只说后来答对没有。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { Notes } from '../src/client/course/notes.js'
import { CourseBoard } from '../src/client/course/index.js'
import { getCourse, loadCourse, resetCourseForTests } from '../src/client/course/state.js'
import { Stage } from '../src/client/lecture/views/stage.js'
import { sampleApi } from '../src/client/study/sample.js'
import { StudyBar } from '../src/client/study/bar.js'
import { setLocale } from '../src/client/text.js'
import { courseSummary, courseView } from '../src/model/course/guide.js'
import { notesOf } from '../src/model/course/notes.js'
import { toCheck } from '../src/model/course/types.js'
import type { Course, CourseView, Quiz } from '../src/model/course/types.js'
import { pausesOf } from '../src/model/lecture/pauses.js'
import type { LectureView, PlotAction, Segment } from '../src/model/lecture/types.js'
import type { StudyTopic } from '../src/model/study.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const at = '2026-12-25T00:00:00.000Z'
const tea: PlotAction = { type: 'plot', id: 'tea', fn: '20 + 70 * e^(-0.09 * x)', xMin: 0, xMax: 40, label: '茶的温度', guess: '它会怎么凉下来？先画一笔。' }
const drawn = (fn: (x: number) => number): number[] => Array.from({ length: 41 }, (_, x) => fn(x))
const LINE = drawn((x) => 90 - 1.7 * x)
const part = (id: string, seq: number, more: Partial<Segment> = {}): Segment => ({ v: 1, id, sessionId: 'a.l1', seq, kind: 'lesson', title: `第 ${seq} 段`, steps: [{ say: '好。' }], createdAt: at, ...more })
const lesson = part('s1', 1, { title: '热茶', last: true, guesses: { tea: LINE }, steps: [{ say: '一杯茶。', do: { type: 'write', id: 'cup', text: '茶 90 度，屋里 20 度' } }, { say: '掉得最猛。', do: tea }, { say: '讲完了。' }] })
const answer = (id: string, seq: number, more: Partial<Segment>): Segment => part(id, seq, { kind: 'answer', title: `回答 ${seq}`, anchor: 's1:0', ...more })
const circled = { at: 's1:0', spots: ['u2-3'], words: '「90」' }
const heard = (segments: Segment[]): LectureView => ({ lecture: { v: 1, sessionId: 'a.l1', topic: '热茶', locale: 'zh', createdAt: at, cursor: { segmentId: 's1', step: 2 }, finishedAt: at, heardTo: 1 }, segments })
const ALL = [lesson, answer('s2', 2, { circled, question: '这是什么意思？' }), answer('s3', 3, { question: '为什么 $20 和 *20* 不一样？', anchor: 's1:1' })]

describe('哪些算停下来', () => {
  const ids = (segments: Segment[]): string[] => pausesOf(heard(segments)).map(({ id }) => id)
  it('猜中的、选了直接听的、还没猜的都不算', () => {
    expect(ids([{ ...lesson, guesses: { tea: drawn((x) => 20 + 70 * Math.exp(-0.09 * x)) } }])).toEqual([])
    expect(ids([{ ...lesson, guesses: { tea: null } }])).toEqual([])
    expect(ids([{ ...lesson, guesses: undefined }])).toEqual([])
    expect(ids([lesson])).toEqual(['s1:1'])
  })
  it('导师自己讲错了的更正、对回答的回应、作废的段都不算；照上课的先后排', () => {
    expect(ids([lesson, answer('s2', 2, { question: '讲错了吧', correction: true }), answer('s3', 3, {}), answer('s4', 4, { question: '问', dropped: true })])).toEqual(['s1:1'])
    expect(ids(ALL)).toEqual(['s2', 's1:1', 's3'])
    // 在听回答时又问一句，排在那份回答后面；还没播到的排最后
    expect(ids([lesson, ALL[1]!, answer('s5', 5, { question: '再问', anchor: 's2:0' }), answer('s6', 6, { question: '还没播', anchor: undefined })])).toEqual(['s2', 's5', 's1:1', 's6'])
  })
  it('自己写的答案，导师说有错的才算，还带上错在哪', () => {
    const asked = part('s1', 1, { steps: [{ say: '算一下。', do: { type: 'ask', question: '面积是多少？' } }], reply: '16/3 - 4 = 2/3' })
    const back = answer('s2', 2, { title: '最后一步的通分', replyTo: ['s1'] })
    expect(pausesOf(heard([asked, back]))).toEqual([])
    expect(pausesOf(heard([{ ...asked, missed: [2] }, back]))).toMatchObject([{ kind: 'wrote', id: 's1:0', what: '面积是多少？', said: '最后一步的通分', answer: { id: 's2' } }])
  })
  it('同一处圈了两次算一处：编号不变，说的是最近那次', () => {
    const twice = pausesOf(heard([ALL[1]!, lesson, answer('s4', 4, { circled, question: '还是不懂' })])).filter(({ kind }) => kind === 'circle')
    expect(twice).toMatchObject([{ id: 's2', said: '还是不懂', answer: { id: 's4' } }])
  })
  it('考哪几处：没答对的先来，都对过了就都再考，最多五处', () => {
    const [open, right] = [{ result: undefined }, { result: 'right' as const }]
    expect(toCheck([open, right, { result: 'missed' }])).toHaveLength(2)
    expect(toCheck([right, right])).toHaveLength(2)
    expect(toCheck(Array.from({ length: 9 }, () => open))).toHaveLength(5)
  })
})

/* ------------------------------------------------------------- 界面 */

const BASE: Course = {
  v: 1, sessionId: 'a', kind: 'short', topic: '热茶', locale: 'zh', createdAt: at, rounds: [], lastLesson: 2, basics: [], confirmedAt: at, startOn: '2026-12-25', open: 'l1',
  plan: { rev: 1, note: '', by: 'tutor', lessons: ['热茶', '冷饮'].map((title, i) => ({ id: `l${i + 1}`, kind: 'lesson', title, goal: '', points: ['要点'], minutes: 10, day: 1 })) },
}
const question = (pause: string | undefined, n: number) => ({ question: `第 ${n} 题`, options: ['对的', '错的'], right: 0, why: '看板书', ...(pause ? { pause } : {}) })
const quizOf = (no: number, pauses: (string | undefined)[], answers: (number | null)[] = []): Quiz => ({ v: 1, sessionId: 'a', lessonId: 'l1', no, createdAt: at, answers, questions: pauses.map((pause, i) => question(pause, i + 1)) })

let course: Course
let quizzes: Quiz[]
let segments: Segment[]
let posts: string[]
const cleanup: (() => void)[] = []
const view = (): CourseView => courseView({ course, quizzes, lectureOf: (id) => (id === 'l1' ? heard(segments) : undefined) })

beforeEach(() => {
  course = BASE; quizzes = [quizOf(1, [undefined, undefined])]; segments = ALL; posts = []
  setLocale('zh'); resetCourseForTests(); localStorage.clear()
  Element.prototype.scrollTo = () => {}
  HTMLCanvasElement.prototype.getContext = (() => null) as never
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
    const path = new URL(url, 'http://localhost').pathname.replace('/diagnostic-tutor/', '')
    const body = init?.method === 'POST' ? JSON.parse(String(init.body)) as Record<string, unknown> : {}
    if (init?.method === 'POST') posts.push(path)
    if (path === 'course/check') course = { ...course, checking: { lessonId: 'l1', pauses: toCheck(view().lessons[0]!.pauses).map(({ id }) => id) } }
    if (path === 'course/quiz/answer') quizzes = quizzes.map((one) => (one.no === body.no ? { ...one, answers: [...one.answers, body.choice as number | null] } : one))
    const reply = path.startsWith('course/notes') ? { notes: notesOf(view(), () => heard(segments)), markdown: '' }
      : path.startsWith('course/') ? { view: view(), tutorRunning: true } : { view: heard(segments), tutorRunning: false }
    return { ok: true, status: 200, json: async () => ({ ok: true, ...reply }) }
  })
})
afterEach(async () => { await act(async () => { while (cleanup.length) cleanup.pop()!() }); vi.unstubAllGlobals() })

async function render(element: React.ReactElement): Promise<HTMLElement> {
  const container = document.body.appendChild(document.createElement('div'))
  const root = createRoot(container)
  cleanup.push(() => { root.unmount(); container.remove() })
  await act(async () => { root.render(element) })
  await settle(30)
  return container
}
const settle = (ms = 30): Promise<void> => act(async () => { await new Promise((resolve) => setTimeout(resolve, ms)) })
const $ = (from: HTMLElement, selector: string): HTMLElement => { const el = from.querySelector<HTMLElement>(selector); if (!el) throw new Error(`no ${selector} in ${from.textContent}`); return el }
const press = async (el: HTMLElement): Promise<void> => { await act(async () => { el.click() }); await settle() }
/** 开着这一节的白板，已经讲完。 */
async function open(): Promise<HTMLElement> {
  resetCourseForTests({ sessionId: 'a', reply: { view: view(), tutorRunning: false }, lesson: 'l1' })
  return render(<CourseBoard sessionId="a" onHome={() => {}} />)
}
const rows = (from: HTMLElement): HTMLElement[] => [...from.querySelectorAll<HTMLElement>('[data-dt2-wb-pause]')]

describe('下课的清单', () => {
  it('每一处说清是什么；学习者自己打的字原样摆，里面的记号不当格式', async () => {
    const it = await open()
    expect(rows(it).map((row) => row.querySelector('b')!.textContent)).toEqual(['「90」', '茶的温度', '为什么 $20 和 *20* 不一样？'])
    expect(rows(it).map((row) => row.querySelector('small')!.textContent)).toEqual(['你问：这是什么意思？', '你画得差不多是一条直线。其实它降得先快后慢。', '讲到「热茶」时问的'])
    // 主按钮还是小测，考这几处只是可以选
    expect(it.querySelectorAll('.dt2-wb-end .dt2-btn-accent')).toHaveLength(1)
    expect($(it, '[data-dt2-wb-act="check-pauses"]').className).not.toContain('accent')
  })
  it('点一处，白板翻回去、那样东西亮一下；问过的翻到导师的回答', async () => {
    const it = await open()
    await press(rows(it)[1]!)
    expect($(it, '[data-lit]').dataset.at).toBe('s1:1')
    await press(rows(it)[2]!)
    expect($(it, '[data-dt2-wb-group="s3"]').dataset.lit).toBe('')
    expect(posts.filter((path) => path.startsWith('course/check'))).toEqual([])
  })
  it('翻回去看过以后又点了接着讲，白板重新跟上，不会把后面的和下课的清单留在屏幕外面', async () => {
    const it = await open()
    await press(rows(it)[0]!)
    expect($(it, '.dt2-wb-follow').textContent).toBe('回到最后')
    await press([...it.querySelectorAll<HTMLElement>('.dt2-wb-end button')].find((el) => el.textContent === '从头再听一遍')!)
    expect(it.querySelector('.dt2-wb-follow')).toBeNull()
  })
  it('不用了就收起来，说清小抄里有；改主意了还能考', async () => {
    const it = await open()
    await press($(it, '[data-dt2-wb-act="check-no"]'))
    expect(it.querySelector('[data-dt2-wb-act="check-no"]')).toBeNull()
    expect($(it, '.dt2-wb-pauses').textContent).toContain('小抄里都有')
    await press($(it, '[data-dt2-wb-act="check-pauses"]'))
    expect(getCourse().tab).toBe('check')
  })
  it('没停下来过就没有这张清单；存成文件给别人的那份也没有', async () => {
    segments = [{ ...lesson, guesses: undefined }]
    expect((await open()).querySelector('.dt2-wb-pauses')).toBeNull()
    segments = ALL
    const now = async () => ({ view: heard(ALL), tutorRunning: false })
    const api = { state: now, start: now, more: now, guess: now, reply: now, anchor: now, cursor: now, question: now }
    const shared = await render(<Stage api={api} shared onReview={() => {}} onHome={() => {}} />)
    expect(shared.querySelector('.dt2-wb-end')).not.toBeNull()
    expect(shared.querySelector('.dt2-wb-pauses')).toBeNull()
  })
  it('试听课也记得，只是不考', async () => {
    const api = sampleApi('zh', 0)
    const { view: first } = await api.state()
    await api.guess(first!.segments[0]!.id, 'memory', drawn((x) => 100 - x * 2))
    await api.question('$为什么$'.repeat(80))
    const { view: after } = await api.state()
    expect(pausesOf(after!).map(({ kind }) => kind)).toEqual(['guess', 'ask'])
  })
})

describe('只考这几处', () => {
  it.each(['刷新先到', '交卷先到'])('提交第 2 题时恰好刷新，保留本题的判词，不用再交一次（%s）', async (order) => {
    quizzes.push(quizOf(2, ['s2', 's1:1', 's3'], [0]))
    resetCourseForTests({ sessionId: 'a', reply: { view: view(), tutorRunning: false }, lesson: 'l1', tab: 'check' })
    const page = await render(<CourseBoard sessionId="a" onHome={() => {}} />)
    const card = $(page, '[data-dt2-quiz-item="1"]')
    const real = fetch
    let submit!: () => void, refresh!: () => void
    const write = new Promise<void>(done => { submit = done })
    const read = new Promise<void>(done => { refresh = done })
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      if (url.endsWith('/quiz/answer')) await write
      // 宿主先取出当时的进度，回到屏幕上可能还要等一会儿。
      const snapshot = await real(url, init)
      if (url.includes('/course/state?')) await read
      return snapshot
    })
    await act(async () => {
      $(card, '.dt2-choice').click()
      const polling = loadCourse('a')
      if (order === '刷新先到') refresh()
      else submit()
      await new Promise(resolve => setTimeout(resolve, 0))
      submit(); refresh()
      await polling
    })
    expect(quizzes[1]!.answers).toEqual([0, 0])
    expect(posts.filter(p => p === 'course/quiz/answer')).toHaveLength(1)
    expect(page.querySelector('[data-dt2-quiz-item="1"] .dt2-verdict')?.textContent).toContain('看板书')
    await press($(page, '[data-dt2-action="next-question"]'))
    expect(page.querySelector('[data-dt2-quiz-item="2"] .dt2-choice:not(:disabled)')).not.toBeNull()
  })

  it('点了就等题；一题一题答，每题说得出考的是哪一处；最后按处说，不影响小测', async () => {
    const it = await open()
    await press($(it, '[data-dt2-wb-act="check-pauses"]'))
    expect(posts).toContain('course/check')
    expect($(it, '[data-dt2-course="waiting"]').textContent).toContain('围着这几处出题')
    // 导师出好了
    course = { ...course, checking: undefined }
    quizzes = [...quizzes, quizOf(2, ['s2', 's1:1', 's3'])]
    await act(async () => { await (await import('../src/client/course/state.js')).loadCourse('a') })
    for (const [i, name] of ['「90」', '茶的温度', '为什么 $20 和 *20* 不一样？'].entries()) {
      expect($(it, '.dt2-grill-top .dt2-place').textContent).toBe(name)
      await press(it.querySelectorAll<HTMLElement>('.dt2-choice')[i === 1 ? 1 : 0]!)
      await press($(it, '[data-dt2-action="next-question"]'))
    }
    const result = $(it, '[data-dt2-check-result]')
    expect(result.dataset.dt2CheckResult).toBe('2/3')
    expect(result.textContent).toContain('这 3 处，答对了 2 处')
    // 没答对的排在前面
    expect([...result.querySelectorAll<HTMLElement>('li')].map((li) => li.dataset.right)).toEqual(['false', 'true', 'true'])
    expect(result.textContent).not.toMatch(/%|掌握|分数/)
    expect(view().lessons[0]).toMatchObject({ done: false, quiz: { answered: 0 } })
    await press($(it, '[data-dt2-action="to-quiz"]'))
    expect($(it, '[data-dt2-course="quiz"]').textContent).toContain('第 1 题')
  })
  it('答到一半去了对话，回来接着答；顶栏这时亮的是「小测」', async () => {
    quizzes = [...quizzes, quizOf(2, ['s2', 's1:1'], [0])]
    const it = await render(<CourseBoard sessionId="a" onHome={() => {}} />)
    expect(getCourse()).toMatchObject({ lesson: 'l1', tab: 'check' })
    expect($(it, '.dt2-place').textContent).toBe('茶的温度')
    const topic = { sessionId: 'a', title: '热茶', course: { phase: 'learning' } } as unknown as StudyTopic
    const bar = await render(<StudyBar topic={topic} mode="teach" narrow={false} />)
    expect($(bar, '[data-dt2-mode="quiz"]').getAttribute('aria-pressed')).toBe('true')
  })
  it('考过以后，清单和小抄都说得出后来答对没有；再点只考没答对的', async () => {
    quizzes = [...quizzes, quizOf(2, ['s2', 's1:1', 's3'], [0, 1, 0])]
    const it = await open()
    expect(rows(it).map((row) => row.querySelector('em')!.textContent)).toEqual(['后来答对了', '还没答对', '后来答对了'])
    expect($(it, '[data-dt2-wb-act="check-pauses"]').textContent).toBe('考我这一处')
    const notes = await render(<Notes view={view()} />)
    const card = $(notes, '[data-dt2-slip-pause="guess"]')
    expect(card.textContent).toContain('还没答对')
    expect(card.textContent).toContain('先快后慢')
    await press($(notes, '[data-dt2-action="cover-notes"]'))
    // 名字露着，差在哪挡住，点一下才看
    expect($(notes, '[data-dt2-slip-pause="guess"] strong').textContent).toBe('茶的温度')
    expect($(notes, '[data-dt2-slip-pause="guess"] .dt2-cloze').textContent).toContain('先快后慢')
    await press($(notes, '[data-dt2-slip-pause="guess"] [data-dt2-action="look-at"]'))
    expect(getCourse()).toMatchObject({ lesson: 'l1', tab: 'board', part: 's1:1' })
  })
  it('导师以后备课看得到哪几处还没答对', () => {
    quizzes = [...quizzes, quizOf(2, ['s2', 's1:1', 's3'], [0, 1, 0])]
    const seen = courseSummary(view(), heard(segments), '2026-12-25')
    expect(seen).toMatch(/- l1 "热茶".*; paused at: "茶的温度"/)
    expect(seen).toContain('guessed "茶的温度" (s1:1) before seeing it; the program told them: "你画得差不多是一条直线。其实它降得先快后慢。"; missed when tested later')
    course = { ...course, checking: { lessonId: 'l1', pauses: ['s1:1'] } }
    expect(courseSummary(view(), heard(segments), '2026-12-25')).toMatch(/Places to test, by number:\n1\) guessed "茶的温度"[^]*Next: If the learner's latest message is a question you have not answered[^]*The learner asked to be tested on the numbered places/)
  })
})
