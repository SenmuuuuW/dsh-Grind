/** 课后题：留题、写过程、导师找第一处停住的地方、下一节从那一步讲起。 */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Context } from '@deepseek-ai/cordis'
import Storage from '@deepseek-ai/dsh-storage'
import * as storageDomain from '@deepseek-ai/dsh-storage-domain'
import * as storageJson from '@deepseek-ai/dsh-storage-json'
import { describe, expect, it } from 'vitest'

import { openCourseStore } from '../src/host/course/store.js'
import { badSums, beginnings, wantsWork } from '../src/model/course/work.js'
import { heard, PLAN, planned, quiz, start, TEACH } from './course-flow.js'
import type { Started } from './course-flow.js'

const stateOf = (text: string): string => text.slice(text.lastIndexOf('[Course State]\nTopic'))
const PROBLEM = '求 $x^2-5x+6=0$ 的两个根。'

/** 听完第 1 节，小测做完，留着一道课后题。 */
async function given(it: Started): Promise<void> {
  await heard(it, 'l1')
  await it.use(it.a, 'course_quiz', { ...quiz('l1'), work: PROBLEM })
  for (const index of [0, 1]) await it.post('/quiz/answer', { lessonId: 'l1', no: 1, index, choice: 0 })
}

describe('课后题', () => {
  it('交上去，导师看出停在第几步，下一节就从那一步讲起，备好没听的开头重写', async () => {
    const it = await planned()
    await heard(it, 'l1')
    expect(stateOf((await it.sees(it.a)).text)).toContain('give it one problem in "work"')
    await given(it)
    // 下一节的开头这时已经备好了
    await it.use(it.a, 'whiteboard_teach', { ...TEACH, lesson: 'l2', last: undefined })
    let { view, reply } = await it.post('/work', { lessonId: 'l1', lines: ['(x-2)(x-3)=0', '2×3 = 5'], stuck: true })
    expect(view.lessons[0]!.done).toBe(true)
    expect(reply.prompted).toBe(true)
    expect(it.asked().at(-1)).toContain('我写了 2 步，下面不会了')
    const seen = await it.sees(it.a)
    expect(seen.text).toContain('# HOMEWORK')
    const handed = stateOf(seen.text)
    expect(handed).toContain('2) "2×3 = 5" [the program finds that "2×3 = 5" does not hold]')
    expect(handed).toMatch(/Next: [^\n]*The learner handed in the homework of lesson l1/)
    // 说的那一步得真有
    await expect(it.use(it.a, 'course_work', { lesson: 'l1', verdict: 'wrong', line: 3, say: '看第 3 步' })).rejects.toThrow('1 to 2')
    await expect(it.use(it.a, 'course_work', { lesson: 'l1', verdict: 'right', say: '都对' })).rejects.toThrow('could not go on')
    await it.use(it.a, 'course_work', { lesson: 'l1', verdict: 'wrong', line: 2, say: '第 2 步的乘法再算一遍。', cause: '把乘看成加' })
    ;({ view, reply } = await it.post('/way', {}))
    expect(view.lessons[1]).toMatchObject({ begins: { lesson: 'l1', line: 2 }, outdated: true })
    expect(reply.stale).toBe('l2')
    await it.post('/freshen')
    expect(it.asked().at(-1)).toContain('先从我课后题停住的那一步讲起')
    const next = stateOf((await it.sees(it.a)).text)
    expect(next).toMatch(/Begin l2 with the homework of l1[^\n]*went wrong at line 2/)
    expect(next).toContain('Your note to yourself: "把乘看成加"')
    await it.use(it.a, 'whiteboard_teach', { ...TEACH, lesson: 'l2' })
    ;({ view, reply } = await it.post('/way', {}))
    expect(view.lessons[1]!.outdated).toBeUndefined()
    expect(view.lessons[1]!.begins).toEqual({ lesson: 'l1', line: 2 })
    expect(reply.stale).toBeUndefined()
    // 改对了再交：开头不用再从那里讲
    await it.post('/work', { lessonId: 'l1', lines: ['(x-2)(x-3)=0', 'x=2, x=3'] })
    await it.use(it.a, 'course_work', { lesson: 'l1', verdict: 'right', say: '拆成两个括号那一步定了答案。' })
    ;({ view, reply } = await it.post('/way', {}))
    expect(view.lessons[1]).toMatchObject({ outdated: true })
    expect(view.lessons[1]!.begins).toBeUndefined()
    expect(stateOf((await it.sees(it.a)).text)).toContain('homework: right after correcting it')
  })

  it('前面缺一块：先问学习者，他点了头才请导师加一节；没说之前，开头先不重写', async () => {
    const it = await planned()
    await given(it)
    await it.use(it.a, 'whiteboard_teach', { ...TEACH, lesson: 'l2', last: undefined })
    await it.post('/work', { lessonId: 'l1', lines: [], stuck: true })
    expect(it.asked().at(-1)).toContain('不知道第一步怎么写')
    await it.use(it.a, 'course_work', { lesson: 'l1', verdict: 'stuck', line: 0, say: '先想想哪两个数乘起来是 6。', before: { title: '因式分解', why: '不拆开就解不出来' } })
    const before = await it.post('/way', {})
    expect(before.reply.stale).toBeUndefined()
    await it.post('/work/bridge', { lessonId: 'l1', yes: true })
    expect(it.asked().at(-1)).toMatch(/第 1 节「极限」后面加一节短的「因式分解」/)
    expect((await it.post('/work/bridge', { lessonId: 'l1', yes: false })).status).toBe(409)
  })

  it('跳过、关掉都行，不挡下一节；关掉的课和短时间搞懂的课不留题', async () => {
    const it = await planned()
    await given(it)
    const { view } = await it.post('/work/skip', { lessonId: 'l1' })
    expect(view).toMatchObject({ next: 'l2', lessons: [{ done: true, work: { question: PROBLEM } }, {}, {}] })
    await it.post('/work/switch', { on: false })
    await heard(it, 'l2')
    expect(stateOf((await it.sees(it.a)).text)).not.toContain('one problem in "work"')
    await it.use(it.a, 'course_quiz', { ...quiz('l2'), work: PROBLEM })
    expect((await it.post('/way', {})).view.lessons[1]!.work).toBeUndefined()
    // 关了，以前留的那道还能写
    expect((await it.post('/work', { lessonId: 'l1', lines: ['x=2'] })).status).toBe(200)
    const short = await start('short')
    expect((await short.sees(short.a)).names).not.toContain('course_work')
    expect(wantsWork({ kind: 'short', locale: 'zh' })).toBe(false)
    expect(wantsWork({ kind: 'short', locale: 'zh', homework: true })).toBe(true)
  })

  it('整门课搬到别的对话，课后题跟着走；删掉时一起删掉', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dtwork-'))
    const ctx = new Context()
    try {
      await ctx.plugin(Storage)
      await ctx.plugin(storageJson, { root: dir })
      await ctx.plugin(storageDomain, { backend: 'json' })
      const store = await openCourseStore(ctx.storageDomain, undefined)
      await store.start({ sessionId: 'a', kind: 'long', topic: '极限', locale: 'zh' })
      await store.setBasics('a', [{ question: '你现在的基础是？', answer: '完全没接触过' }])
      await store.setPlan('a', PLAN)
      await store.addQuiz('a', { ...quiz('l1'), work: PROBLEM })
      await store.carry('a', 'b')
      expect(store.view('b')!.lessons[0]!.work).toMatchObject({ sessionId: 'b', question: PROBLEM })
      await store.erase('a')
      expect([store.works('a').length, store.works('b').length]).toEqual([0, 1])
    } finally { await ctx.fiber.dispose(); await rm(dir, { recursive: true, force: true }) }
  })
})

describe('下一节从哪讲起', () => {
  const work = (at: string, line = 1) => ({ v: 1 as const, sessionId: 'a', lessonId: 'l1', createdAt: '', question: '', turns: [{ at, lines: ['x'], review: { at, verdict: 'wrong' as const, line, say: '' } }] })
  const lessons = [{ id: 'l1', kind: 'lesson' as const, work: work('2') }, { id: 'l2', kind: 'lesson' as const }, { id: 'l3', kind: 'test' as const }, { id: 'l4', kind: 'lesson' as const }]
  it('没赶上已经听过的那一节，就顺延到后面第一节讲课的', () => {
    expect([...beginnings(lessons, () => ({ heard: false }))]).toEqual([['l2', { lesson: 'l1', line: 1 }]])
    expect([...beginnings(lessons, (id) => (id === 'l2' ? { heard: true, at: '1' } : { heard: false }))]).toEqual([['l4', { lesson: 'l1', line: 1 }]])
    expect([...beginnings(lessons, (id) => (id === 'l2' ? { heard: true, at: '3' } : { heard: false }))]).toEqual([['l2', { lesson: 'l1', line: 1 }]])
  })
})

describe('程序先算一遍', () => {
  it('只管全是数的等式，带字母、单位的不管', () => {
    expect(badSums('x = 3×4 = 15')).toEqual(['3×4 = 15'])
    expect(badSums('所以 12÷4 = 3')).toEqual([])
    for (const fine of ['x2 = 4', 'x+2 = 4', '2x+3 = 7', '3 km = 3000 m', '3 = 3x', 'sin 2 = 4', 'a1 = 2, a2 = 4', '1/3 = 0.333', 'f(2) = 5', 'x² = 4']) expect(badSums(fine), fine).toEqual([])
  })
})
