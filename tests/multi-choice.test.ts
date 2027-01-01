/** 多选题：出得来、判得对、旧小测照样读得出；没答之前不说有几个对的。 */
import { afterEach, describe, expect, it, vi } from 'vitest'

import { branch } from '../tools/lessons/circuit/plans.js'
import { STUDY_PREFIX } from '../src/host/http-study.js'
import { circuitProblems } from '../src/model/circuit/quiz.js'
import { quizModels } from '../src/model/circuit/plan.js'
import { readoutProblems } from '../src/model/circuit/readout.js'
import { courseSummary } from '../src/model/course/guide.js'
import { notesOf } from '../src/model/course/notes.js'
import { namedOnce } from '../src/model/course/once.js'
import { fits, isPartly, isRight, moved, textOf } from '../src/model/course/picks.js'
import { QuizArgsSchema, QuizSchema } from '../src/model/course/schema.js'
import { keyed } from '../src/model/options.js'
import type { RecallReply, RecallView } from '../src/model/recall.js'
import { heard, planned } from './course-flow.js'

const OPTIONS = ['在闭区间上连续', '在开区间内可导', '两端函数值相等', '导数处处为正']
const RIGHT = OPTIONS.slice(0, 3)
const SEVERAL = { question: '罗尔定理要用到下面哪几个条件？', options: OPTIONS, answer: RIGHT, why: '导数处处为正时两端函数值不可能相等。', point: 1 }
const SINGLE = { question: '1 + 1 = ?', options: ['1', '2'], answer: '2', why: '数一数' }
const send = (...questions: object[]) => ({ lesson: 'l1', questions })
afterEach(() => { vi.useRealTimers() })

describe('选得对不对', () => {
  it('多选要一项不多、一项不少；单选照旧；说不准不算对', () => {
    expect(isRight([0, 2], [0, 2])).toBe(true)
    expect(isRight([0], [0, 2])).toBe(false)
    expect(isRight([0, 1, 2], [0, 2])).toBe(false)
    expect(isRight([0, 1], [0, 2])).toBe(false)
    expect(isRight(1, 1)).toBe(true)
    expect(isRight(null, [0, 2])).toBe(false)
    expect(isRight(undefined, undefined)).toBe(false)
    expect([isPartly([0], [0, 2]), isPartly([0, 1], [0, 2]), isPartly([1], [0, 2])]).toEqual([true, false, false])
  })
  it('交上来的要和题对得上：单选不收一组，多选不收一个，也不收重样的和没有的', () => {
    const several = { options: OPTIONS, right: [0, 1, 2] }
    expect(fits([0, 3], several)).toBe(true)
    expect([1, [], [1, 1], [4]].map((one) => fits(one, several))).toEqual([false, false, false, false])
    expect([0, null, [0], 2].map((one) => fits(one, { options: ['1', '2'], right: 1 }))).toEqual([true, true, false, false])
  })
  it('换了顺序还是从小到大；几项连成一句', () => {
    expect(moved([0, 2], (i) => [3, 1, 0][i]!)).toEqual([0, 3])
    expect(textOf(OPTIONS, [0, 2])).toBe('在闭区间上连续；两端函数值相等')
    expect(textOf(['speed', 'mass'], [0, 1])).toBe('speed; mass')
  })
})

describe('认出题库里的答案', () => {
  it('一组原文、一组字母、「ABD」「A、C」都认得；一组里只剩一项的就是单选', () => {
    const options = ['A. 甲', 'B. 乙', 'C. 丙', 'D. 丁']
    for (const answer of [['甲', '乙', '丁'], ['A', 'B', 'D'], 'ABD', 'A、B、D', '答案：A, B, D']) expect(keyed({ options, answer })).toEqual({ options: ['甲', '乙', '丙', '丁'], answer: ['甲', '乙', '丁'] })
    expect(keyed({ options, answer: ['B. 乙', 'B'] }).answer).toBe('乙')
    expect(keyed({ options, answer: 'C' }).answer).toBe('丙')
  })
  it('选项里本来就在说 AB、AA 的，不当成选项的编号', () => {
    expect(keyed({ options: ['A 型', 'B 型', 'AB 型'], answer: 'AB' }).answer).toBe('AB')
    expect(keyed({ options: ['显性纯合', '杂合'], answer: 'AA' }).answer).toBe('AA')
    expect(keyed({ options: ['$AB$', '$BC$'], answer: 'AB' }).answer).toBe('$AB$')
  })
  it('去掉重复的英文名时，几个正确答案跟着改', () => {
    const one = namedOnce({ question: '极限（limit）存在要哪几条？', options: ['左极限（limit）存在', '右极限（limit）存在', '函数有定义'], answer: ['左极限（limit）存在', '右极限（limit）存在'], why: '两边相等' })
    expect(one.answer).toEqual(['左极限存在', '右极限存在'])
    expect(one.options).toEqual(['左极限存在', '右极限存在', '函数有定义'])
  })
  it('带图的：电路题照样查图，不硬对读数；实验读数只有一个，不收多选', () => {
    const circuit = branch()
    const base = { question: 'R1 正常工作时，下面哪些说法对？', options: ['电流是 2 A', '电压是 6 V', '功率是 3 W'], answer: ['电流是 2 A', '电压是 6 V'] }
    expect(circuitProblems({ ...base, circuit })).toEqual([])
    expect(circuitProblems({ ...base, question: 'R9 正常工作时，下面哪些说法对？', circuit }).join()).toContain('R9')
    expect(readoutProblems({ options: ['1 V', '2 V'], answer: ['1 V', '2 V'], lab: { model: quizModels[0]! } }).join()).toContain('exactly one option')
  })
  it('参数里答案写一个、写一组都收；空的不收', () => {
    expect(QuizArgsSchema.safeParse(send(SEVERAL, SINGLE)).success).toBe(true)
    expect(QuizArgsSchema.safeParse(send({ ...SEVERAL, answer: [] })).success).toBe(false)
  })
})

describe('从出题到回顾', () => {
  async function given() {
    const it = await planned()
    await heard(it, 'l1')
    await it.use(it.a, 'course_quiz', send(SEVERAL, SINGLE))
    const { view } = await it.post('/lesson', { lessonId: 'l1' })
    const answer = async (index: number, choice: unknown) => it.post('/quiz/answer', { lessonId: 'l1', no: 1, index, choice })
    const at = (texts: readonly string[]) => texts.map((text) => view.lessons[0]!.quiz!.items[0]!.options.indexOf(text))
    return { it, item: view.lessons[0]!.quiz!.items[0]!, answer, at }
  }

  it('没答之前只说能多选，不给答案；全选对才算对，先点哪个都行', async () => {
    const { item, answer, at } = await given()
    expect(item.multi).toBe(true)
    expect(Object.keys(item)).not.toEqual(expect.arrayContaining(['right']))
    expect(JSON.stringify(item)).not.toContain('导数处处为正时')
    // 单选那样交一个、交空的、交没有的，都不收，题还停在原处
    for (const wrong of [0, [], [0, 0], [9]]) expect((await answer(0, wrong)).status).toBe(400)
    const { view } = await answer(0, at(RIGHT).reverse())
    const quiz = view.lessons[0]!.quiz!
    expect(quiz).toMatchObject({ answered: 1, correct: 1 })
    expect(quiz.items[0]!.right).toEqual(at(RIGHT).sort())
    expect(quiz.items[0]!.right).toEqual(quiz.items[0]!.chosen)
    expect(quiz.items[1]!.multi).toBeUndefined()
    // 单选题不收一组
    expect((await answer(1, [0])).status).toBe(400)
    expect((await answer(1, quiz.items[1]!.options.indexOf('2'))).view.lessons[0]!.quiz).toMatchObject({ correct: 2, done: true })
  })

  it('没选全就算错：进错题、进小抄，导师看得到选了哪几项、对的是哪几项', async () => {
    const { answer, at } = await given()
    const { view } = await answer(0, at(RIGHT.slice(0, 2)))
    const lesson = view.lessons[0]!
    expect(lesson.quiz).toMatchObject({ answered: 1, correct: 0 })
    expect(lesson.marks[0]).toMatchObject({ asked: 1, right: 0, missed: true })
    for (const text of RIGHT) expect(lesson.marks[0]!.slips![0]!.right).toContain(text)
    expect(lesson.marks[0]!.slips![0]!.chose).not.toContain('两端函数值相等')
    const missed = notesOf(view, () => undefined)[0]!.missed[0]!
    for (const text of RIGHT) expect(missed.answer).toContain(text)
    const line = courseSummary(view, undefined, '2026-12-24').split('\n').find((text) => text.includes('罗尔定理'))!
    expect(line).toContain('all of them needed')
    for (const text of RIGHT) expect(line).toContain(JSON.stringify(text))
  })

  it('每天回顾：说明能多选，不带答案；选全了才算记得', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-24T10:00'))
    const { it, answer, at } = await given()
    await answer(0, at(RIGHT.slice(0, 1)))
    await answer(1, null)
    vi.setSystemTime(new Date('2026-12-25T10:00'))
    const RECALL = `${STUDY_PREFIX}/recall`
    const { cards } = (await it.call(RECALL)).body as unknown as RecallView
    const [several, single] = [cards.find((one) => one.question === SEVERAL.question)!, cards.find((one) => one.question === SINGLE.question)!]
    expect(several.multi).toBe(true)
    expect(single.multi).toBeUndefined()
    expect(several).not.toHaveProperty('right')
    expect((await it.call(RECALL, { id: several.id, choice: 0 })).status).toBe(409)
    const reply = (await it.call(RECALL, { id: several.id, choice: at(RIGHT).reverse() })).body as unknown as RecallReply
    expect(reply).toMatchObject({ correct: true, right: at(RIGHT).sort(), due: '2026-12-28' })
  })

  it('一组里有一项对不上选项，就退回去说清楚', async () => {
    const it = await planned()
    await heard(it, 'l1')
    await expect(it.use(it.a, 'course_quiz', send({ ...SEVERAL, answer: [...RIGHT, '可以积分'] }, SINGLE))).rejects.toThrow('question 1: "answer" must be copied exactly')
  })
})

describe('以前的小测', () => {
  it('答案是一个数字的，原样读得出来；新的一组也存得下', () => {
    const base = { v: 1, sessionId: 'a', lessonId: 'l1', no: 1, createdAt: '2026-12-24T01:00:00.000Z' }
    const old = { ...base, questions: [{ question: '1 + 1 = ?', options: ['1', '2'], right: 1, why: '数一数' }, { question: '2 + 2 = ?', options: ['4', '5'], right: 0, why: '数一数' }], answers: [1, null] }
    expect(QuizSchema.parse(old)).toEqual(old)
    const fresh = { ...base, questions: [{ question: '哪几个？', options: OPTIONS, right: [0, 1, 2], why: '看条件' }], answers: [[0, 1]] }
    expect(QuizSchema.parse(fresh)).toEqual(fresh)
  })
})
