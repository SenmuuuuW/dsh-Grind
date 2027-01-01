import { afterEach, describe, expect, it, vi } from 'vitest'

import { answer, answerQuiz, askMore, freshen, getCourse, loadCourse, openMore, resetCourseForTests } from '../src/client/course/state.js'

function held() {
  let release!: () => void
  const wait = new Promise<void>(resolve => { release = resolve })
  return { release, wait }
}
const reply = (query: string) => Response.json({ view: null, tutorRunning: false, query })
afterEach(() => { resetCourseForTests(); vi.unstubAllGlobals() })

describe('读课时不能盖掉交卷回执', () => {
  it('切到另一门课不等原课，迟到的刷新和失败也不能跳回去', async () => {
    resetCourseForTests({ sessionId: 'a' })
    const answer = held()
    const stale = held()
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.endsWith('/quiz/answer')) { await answer.wait; return reply('A 写入') }
      if (url.endsWith('=a')) { await stale.wait; throw new Error('A 的旧请求') }
      return reply('B 课程')
    })
    const early = loadCourse('a')
    const sending = answerQuiz('l1', 2, 1, 0)
    const late = loadCourse('a')
    await loadCourse('b')
    expect(getCourse()).toMatchObject({ sessionId: 'b', reply: { query: 'B 课程' }, busy: false })
    answer.release(); stale.release()
    expect(await sending).toBe(false)
    await Promise.all([early, late])
    expect(getCourse()).toMatchObject({ sessionId: 'b', reply: { query: 'B 课程' }, error: null, loadFailed: false })
  })

  it('刚离开又回到同一门课，等这份答卷落盘后再读一次，旧页面不抢回焦点', async () => {
    resetCourseForTests({ sessionId: 'a', lesson: 'l1' })
    const post = held()
    let saved = false
    const reads: string[] = []
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.endsWith('/quiz/answer')) { await post.wait; saved = true; return reply('之前的界面') }
      if (url.endsWith('=b')) return reply('另一门课')
      reads.push(saved ? '判完' : '未判')
      return reply(reads.at(-1)!)
    })
    const first = answerQuiz('l1', 2, 1, 0)
    await loadCourse('b')
    const reopened = loadCourse('a')
    post.release()
    await reopened
    expect(await first).toBe(false)
    expect(reads).toEqual(['判完'])
    expect(getCourse()).toMatchObject({ sessionId: 'a', lesson: null, busy: false, reply: { query: '判完' } })
  })

  it('重备期间的刷新不覆盖新的备课状态，交卷冲突仍能读取已交答案', async () => {
    resetCourseForTests({ sessionId: 'a' })
    const changes = held()
    let version = '旧课'
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.endsWith('/freshen')) { await changes.wait; version = '新课' }
      if (url.endsWith('/quiz/answer')) {
        version = '已交卷'
        return Response.json({ ok: false, error: { code: 'conflict' } }, { status: 409 })
      }
      return reply(version)
    })
    const updating = freshen()
    const poll = loadCourse('a')
    changes.release()
    await Promise.all([updating, poll])
    expect(getCourse().reply?.query).toBe('新课')
    expect(await answerQuiz('l1', 2, 1, 0)).toBe(false)
    expect(getCourse()).toMatchObject({ sessionId: 'a', reply: { query: '已交卷' }, busy: false, error: 'conflict' })
  })

  it('摸底最后一题在路上时换课，不把上一门课的答案填进新课', async () => {
    const gate = held()
    const batch = { id: 'basics', own: false, questions: ['题目', '讲法', '学法'].map(question => ({ question, options: [] })) }
    resetCourseForTests({ sessionId: 'a', answers: { batch: 'basics', given: ['热传导', '按课本来'], was: ['热传导', '按课本来', '直接听'] } })
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.endsWith('/basics')) await gate.wait
      return reply('已读')
    })
    const last = answer(batch, '直接听')
    await loadCourse('b')
    await answer(batch, '操作系统')
    gate.release()
    await last
    expect(getCourse().answers).toEqual({ batch: 'basics', given: ['操作系统'], was: [] })
  })

  it('扩课请求的迟到失败只恢复原选择，不能覆盖后来打开的单元', async () => {
    const gate = held()
    vi.stubGlobal('fetch', async (url: string) => {
      if (url.endsWith('/plan/ask')) { await gate.wait; throw new Error('离线') }
      return Response.json({ view: { course: { plan: { rev: 1 } }, lessons: [] }, tutorRunning: false })
    })
    await loadCourse('a')
    const request = askMore('第一单元', '再讲一次')
    openMore('第二单元')
    gate.release()
    await request
    expect(getCourse().more).toEqual({ at: '第二单元' })
    await askMore('原来这节', '再看一遍')
    expect(getCourse().more).toEqual({ at: '原来这节' })
  })
})
