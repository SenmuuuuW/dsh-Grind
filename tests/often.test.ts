/** 同一个知识点反复错：课上的、小测的、后面课里再考到的，归到一起；第二次错的时候当场专门补，补过、答对了就不再提。 */
import { describe, expect, it } from 'vitest'

import { COURSE_PREFIX } from '../src/host/course/http.js'
import { API_PREFIX as LECTURE } from '../src/host/lecture/http.js'
import { lessonKey } from '../src/model/course/types.js'
import type { CourseView } from '../src/model/course/types.js'
import type { LectureView } from '../src/model/lecture/types.js'
import { keepsGoingWrong } from '../src/model/course/slips.js'
import { BASICS, QUESTIONS, start } from './course-flow.js'

/** 换几个科目走同一条路，免得只认一门课。 */
const SUBJECTS = [
  { topic: '经济学入门', point: '机会成本（Opportunity cost）：放掉的里面最好的那一样', ask: '去看免费的演唱会，放掉了什么？', right: '打工挣的 200 元', wrong: '什么都没放掉' },
  { topic: '高中生物', point: '主动运输（Active transport）：逆着浓度差搬，要花能量', ask: '钠离子从少的一边搬到多的一边，靠什么？', right: '消耗 ATP', wrong: '自己扩散过去' },
  { topic: '英语语法', point: '现在完成时（Present perfect）：过去的事，和现在有关系', ask: '「钥匙丢了，现在进不了门」怎么说？', right: 'I have lost my key.', wrong: 'I lost my key yesterday.' },
] as const

async function course({ topic, point }: { readonly topic: string; readonly point: string }) {
  const it = await start('long', undefined, topic)
  const { post } = it
  await it.use(it.a, 'course_ask', QUESTIONS)
  const { view } = await post('/basics', { answers: BASICS })
  await post('/answers', { roundId: view.asking!.id, answers: ['求导', null] })
  const lesson = (title: string, points: string[], day: number) => ({ kind: 'lesson', title, en: 'Lesson', goal: `会做${title}`, points, minutes: 7, day })
  await it.use(it.a, 'course_plan', { note: '一节接一节', lessons: [lesson('第一课', [point, '别的（Other）：另一样'], 1), lesson('第二课', ['新的（New）：下一样'], 2)] })
  await post('/plan/confirm', { rev: 1, today: '2026-12-24' })
  await post('/lesson', { lessonId: 'l1' })
  const state = async (): Promise<CourseView> => (await it.call(`${COURSE_PREFIX}/state?sessionId=a`)).body.view as CourseView
  const board = async (id = 'l1'): Promise<LectureView> => (await it.call(`${LECTURE}/state?sessionId=${lessonKey('a', id)}`)).body.view as LectureView
  const teach = async (id: string, args: Record<string, unknown>): Promise<string> => String((await it.use(it.a, 'whiteboard_teach', { kind: 'lesson', title: '一段', lesson: id, ...args })).part)
  const reply = async (id: string, segmentId: string, text: string): Promise<LectureView> => (await it.call(`${LECTURE}/reply`, { sessionId: lessonKey('a', id), segmentId, text })).body.view as LectureView
  const cursor = (id: string, segmentId: string, step = 1, playing?: boolean) => it.call(`${LECTURE}/cursor`, { sessionId: lessonKey('a', id), cursor: { segmentId, step, playing } })
  return { ...it, state, board, teach, reply, cursor }
}
type Subject = (typeof SUBJECTS)[number]
const steps = ({ ask, right, wrong }: Subject, id: string, extra: Record<string, unknown> = {}) => [
  { say: '看这里。', do: { type: 'write', id, text: '先看这一样' } },
  { say: ask, do: { type: 'ask', question: ask, options: [wrong, right], answer: right, replies: ['不是这个，再想想它要花什么。', '对，就是它。', '是第二样。'], ...extra } },
]

describe.each(SUBJECTS)('$topic', (subject) => {
  it('头一回选错：照说备好的那一句，不叫导师；第二回在同一处又错：叫导师当场专门补', async () => {
    const it = await course(subject)
    const one = await it.teach('l1', { steps: steps(subject, 'n1', { point: 1 }), covers: [1, 2] })
    await it.cursor('l1', one)
    expect((await it.reply('l1', one, subject.wrong)).segments.at(-1)).toMatchObject({ kind: 'answer', instant: true })
    // 可以叫它接着备下一段，但不为这一次错专门叫它
    expect(it.asked().join('')).not.toMatch(/又错了/)
    expect((await it.state()).lessons[0]!.marks[0]).toMatchObject({ asked: 0, missed: true, slips: [{ in: 'l1', on: 'board', chose: subject.wrong, right: subject.right }] })
    // 课上选错的也进「停下来的地方」，课后能专门考这一处
    expect((await it.state()).lessons[0]!.pauses).toMatchObject([{ kind: 'pick', what: subject.ask, said: `选了 ${subject.wrong}，正确的是 ${subject.right}` }])
    expect((await it.sees(it.a)).text).toMatch(/chose a wrong option on the board/)

    // 没写 point，可这一段只讲了一个知识点，就是它
    const two = await it.teach('l1', { steps: steps(subject, 'n2'), covers: [1] })
    await it.cursor('l1', two)
    const after = await it.reply('l1', two, subject.wrong)
    expect(after.segments.at(-1)!.id).toBe(two)
    expect(it.asked().at(-1)).toMatch(/又错了.*我以前也错过.*请专门帮我/)
    expect((await it.sees(it.a)).text).toMatch(/on a point they had got wrong before/)

    // 先备好，播到末步才听完。
    await it.use(it.a, 'whiteboard_teach', { kind: 'answer', title: '专门补一补', lesson: 'l1', steps: [{ say: '这一处前面也绊过你。', do: { type: 'write', id: 'm1', text: '并排比一比' } }] })
    const mend = (await it.board()).segments.at(-1)!
    expect(mend).toMatchObject({ kind: 'answer', mends: 'l1:1' })
    expect((await it.state()).lessons[0]!.marks[0]).toMatchObject({ again: { since: 0, mended: false, mend: { part: mend.id } } })
    expect((await it.sees(it.a)).text).toContain('prepared but not heard through')
    await it.cursor('l1', mend.id, 0, true)
    expect((await it.state()).lessons[0]!.marks[0]!.again?.mended).toBe(false)
    await it.cursor('l1', mend.id, 0)
    expect((await it.state()).lessons[0]!.marks[0]).toMatchObject({ again: { since: 0, mended: true } })
    expect((await it.sees(it.a)).text).toMatch(/Went wrong more than once[\s\S]*You have come back to it since/)
  })
})

describe('把散在各处的错归到一起', () => {
  const [eco] = SUBJECTS
  const quiz = (id: string, more: Record<string, unknown>[]) => ({ lesson: id, questions: more.map((one, i) => ({ question: `第 ${i + 1} 题：放掉了什么？`, options: ['最好的那一样', '所有的加起来'], answer: '最好的那一样', why: '只能去一个地方，放掉的也只有一样。', ...one })) })

  it('末步刚开头不盖完成日期，也不把知识点算作听过；重听保留完成记录', async () => {
    const it = await course(eco)
    const id = await it.teach('l1', { steps: [{ say: '看这里。', do: { type: 'write', id: 'n1', text: '一样' } }, { say: '就这样。' }], covers: [1, 2], last: true })
    await it.cursor('l1', id, 1, true)
    const { lecture } = await it.board()
    expect(lecture.finishedAt).toBeUndefined()
    expect(lecture.heardTo).toBe(0)
    expect((await it.state()).lessons[0]!.marks[0]!.heard).toBe(false)
    await it.cursor('l1', id)
    const { finishedAt } = (await it.board()).lecture
    expect(finishedAt).toBeDefined()
    await it.cursor('l1', id, 1, true)
    expect((await it.board()).lecture.finishedAt).toBe(finishedAt)
    expect((await it.state()).lessons[0]!.marks[0]!.heard).toBe(true)
  })

  it('后面课里的小测考到前面的知识点，也算在前面那一节头上；写错了课号不退回', async () => {
    const it = await course(eco)
    const one = await it.teach('l1', { steps: [{ say: '看这里。', do: { type: 'write', id: 'n1', text: '一样' } }, { say: '就这样。' }], covers: [1, 2], last: true })
    await it.cursor('l1', one)
    await it.use(it.a, 'course_quiz', quiz('l1', [{ point: 1 }, { point: 2 }]))
    const wrongAt = async (id: string, index: number) => (await it.state()).lessons.find((lesson) => lesson.id === id)!.quiz!.items[index]!.options.indexOf('所有的加起来')
    await it.post('/quiz/answer', { lessonId: 'l1', no: 1, index: 0, choice: await wrongAt('l1', 0) })
    await it.post('/quiz/answer', { lessonId: 'l1', no: 1, index: 1, choice: 1 - await wrongAt('l1', 1) })
    expect((await it.state()).lessons[0]!.marks.map(({ missed, again }) => [missed, again])).toEqual([[true, undefined], [false, undefined]])

    await it.post('/lesson', { lessonId: 'l2' })
    const two = await it.teach('l2', { steps: [{ say: '看这里。', do: { type: 'write', id: 'k1', text: '新的一样' } }, { say: '就这样。' }], covers: [1], last: true })
    await it.cursor('l2', two)
    await it.use(it.a, 'course_quiz', quiz('l2', [{ of: 'l1', point: 1 }, { of: 'l9', point: 1 }, { of: 'l1', point: 7 }]))
    await it.post('/quiz/answer', { lessonId: 'l2', no: 1, index: 0, choice: await wrongAt('l2', 0) })
    const [first, second] = (await it.state()).lessons
    expect(first!.marks[0]).toMatchObject({ asked: 2, right: 0, missed: true, again: { since: 0, mended: false } })
    expect(first!.marks[0]!.slips!.map((slip) => [slip.in, slip.on])).toEqual([['l1', 'quiz'], ['l2', 'quiz']])
    expect(second!.marks[0]!.slips).toBeUndefined()
    expect((await it.sees(it.a)).text).toMatch(/"of": "l1", "point": 1 .*2 times.*Nobody has come back to it yet/)
  })

  it('错两次才算反复；后来又答对两次，就过去了', () => {
    const slip = { in: 'l1', on: 'quiz' as const, question: 'q', chose: 'a' }
    expect(keepsGoingWrong({ slips: [slip], since: 0 })).toBe(false)
    expect(keepsGoingWrong({ slips: [slip, slip], since: 1 })).toBe(true)
    expect(keepsGoingWrong({ slips: [slip, slip], since: 2 })).toBe(false)
    expect(keepsGoingWrong({ slips: [slip, slip], since: 0, recent: 1 })).toBe(false)
    expect(keepsGoingWrong({ slips: [slip, { ...slip, chose: null }], since: 0 })).toBe(false)
  })

  it('自己写的回答讲错了，导师指明是哪一点，也算一次', async () => {
    const it = await course(eco)
    const one = await it.teach('l1', { steps: [{ say: '看这里。', do: { type: 'write', id: 'n1', text: '一样' } }, { say: '你来说。', do: { type: 'ask', question: '机会成本是什么？' } }], covers: [1] })
    await it.cursor('l1', one)
    await it.reply('l1', one, '就是花出去的钱')
    await it.use(it.a, 'whiteboard_teach', { kind: 'answer', title: '回应', lesson: 'l1', missed: [1, 5], steps: [{ say: '花出去的钱只是一部分。', do: { type: 'write', id: 'm1', text: '还有放掉的' } }] })
    expect((await it.state()).lessons[0]!.marks[0]).toMatchObject({ missed: true, slips: [{ on: 'words', chose: '就是花出去的钱' }] })
  })

  it('没有对错的提问，选哪个都不算错', async () => {
    const it = await course(eco)
    const one = await it.teach('l1', { steps: steps(eco, 'n1', { answer: 'none', point: 1, replies: ['有道理。', '也有道理。', '都行。'] }), covers: [1] })
    await it.cursor('l1', one)
    await it.reply('l1', one, eco.wrong)
    expect((await it.state()).lessons[0]!.marks[0]).toMatchObject({ missed: false })
  })
})
