/** 平时回答用的推理等级：举手时当场选的，或者主页里给平时回答选的。只管这次回答，答完换回这门课原来的。DSH 的模型服务是假的。 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'

import { AskEfforts } from '../src/host/lecture/effort.js'
import { API_PREFIX as LECTURE } from '../src/host/lecture/http.js'
import { lessonKey } from '../src/model/course/types.js'
import type { ModelPick } from '../src/model/own-model.js'
import { planned } from './course-flow.js'

const KEY = lessonKey('a', 'l1')
const PART = { kind: 'lesson', title: '极限', steps: [{ say: '看这里', do: { type: 'write', id: 'n', text: '越来越近' } }, { say: '就这样' }], covers: [1] }
const ANSWER = { kind: 'answer', title: '为什么', steps: [{ say: '因为差得越来越少。' }] }
const USUAL: ModelPick = { provider: 'kimi', model: 'k3', reasoningEffort: 'high' }

async function teaching(usual: ModelPick = USUAL) {
  const it = await planned()
  it.ctx.provide('llm' as never, {
    listProviders: () => [{ id: 'kimi' }], listModels: async () => [],
    resolveModelInfo: async (_: string, id: string) => (id === 'plain' ? {} : { reasoning: { efforts: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }, { id: 'max', name: 'Max' }], defaultEffort: 'high' } }),
  } as never)
  let current = usual
  const select = vi.fn((next: ModelPick) => { current = next })
  Object.assign(it.a, { model: { current: () => current, select } })
  await it.post('/lesson', { lessonId: 'l1' })
  await it.use(it.a, 'whiteboard_teach', PART)
  const state = async () => (await it.call(`${LECTURE}/state?sessionId=${KEY}`)).body.view as unknown as { segments: { id: string }[] }
  await it.call(`${LECTURE}/cursor`, { sessionId: KEY, cursor: { segmentId: (await state()).segments[0]!.id, step: 0 } })
  return {
    ...it, select, board: state, now: () => current.reasoningEffort, pick: () => current, change: (next: ModelPick) => { current = next },
    /** 主页「模型」里给平时回答选一档。 */
    answers: (answerEffort: string, model = 'k3') => it.call('/diagnostic-tutor/study/model', { own: { provider: 'kimi', model, reasoningEffort: 'high', answerEffort } }),
    ask: (effort?: string) => it.call(`${LECTURE}/question`, { sessionId: KEY, text: '为什么？', effort }),
    efforts: async () => (await it.call(`${LECTURE}/efforts?sessionId=${KEY}`)).body,
    kept: async () => JSON.parse(await readFile(join(it.root, 'diagnostic-tutor', 'ask-effort.json'), 'utf8')) as Record<string, unknown>,
  }
}

it('列得出这门课的模型有哪几档；叫导师之前换上，答完换回来', async () => {
  const it = await teaching()
  expect(await it.efforts()).toMatchObject({ now: 'High', efforts: [{ id: 'low', name: 'Low' }, { id: 'high', name: 'High' }, { id: 'max', name: 'Max' }] })
  it.a.steer.mockClear()
  await it.ask('max')
  expect(it.now()).toBe('max')
  expect(it.select.mock.invocationCallOrder[0]!).toBeLessThan(it.a.steer.mock.invocationCallOrder[0]!)
  // 正换着的时候再打开，「和上课一样」说的还是原来那一档
  expect((await it.efforts()).now).toBe('High')
  await it.use(it.a, 'whiteboard_teach', ANSWER)
  expect(it.now()).toBe('high')
  await vi.waitFor(async () => expect(await it.kept()).toEqual({}))
})

it('回答分两次来的，下半截讲完才换回来', async () => {
  const it = await teaching()
  await it.ask('max')
  await it.use(it.a, 'whiteboard_teach', { ...ANSWER, more: true })
  expect(it.now()).toBe('max')
  await it.use(it.a, 'whiteboard_teach', { ...ANSWER, title: '算给你看' })
  expect(it.now()).toBe('high')
})

it('没选、选的这个模型没有、模型不分档：都照这门课原来的，照样能问', async () => {
  const it = await teaching()
  await it.ask()
  await it.ask('ultra')
  await it.ask('high')
  expect(it.select).not.toHaveBeenCalled()
  const plain = await teaching({ provider: 'kimi', model: 'plain' })
  expect((await plain.efforts()).efforts).toEqual([])
  expect((await plain.ask('max')).status).toBe(200)
  expect(plain.select).not.toHaveBeenCalled()
})

it('还没答完又问一句，换了一档：答完回到最初的，不是上一问的', async () => {
  const it = await teaching()
  await it.ask('max')
  await it.ask('low')
  expect(it.now()).toBe('low')
  await it.ask()
  expect(it.now()).toBe('high')
})

it('没等答完就去上别的一节：那一节照原来的备课', async () => {
  const it = await teaching()
  await it.ask('max')
  it.a.steer.mockClear()
  await it.post('/lesson', { lessonId: 'l2' })
  expect(it.now()).toBe('high')
  expect(it.select.mock.invocationCallOrder.at(-1)!).toBeLessThan(it.a.steer.mock.invocationCallOrder[0]!)
})

it('他中途在 DSH 里自己换了模型：以他换的为准，不再改回去', async () => {
  const it = await teaching()
  await it.ask('max')
  it.change({ provider: 'kimi', model: 'k4', reasoningEffort: 'low' })
  await it.use(it.a, 'whiteboard_teach', ANSWER)
  expect(it.now()).toBe('low')
})

it('没答完就关了 DSH：下次叫导师时，答完了的照样换得回来，还没答的留着', async () => {
  const it = await teaching()
  await it.ask('max')
  let raised = true
  const again = await new AskEfforts(it.ctx, { view: () => ({ lecture: { raised }, segments: [] }) as never }, { dir: join(it.root, 'diagnostic-tutor'), effortsOf: async () => ({ efforts: [] }), answering: () => undefined, newer: () => undefined, follow: () => undefined }).load()
  again.settle('a')
  expect(it.now()).toBe('max')
  raised = false
  again.settle('a')
  expect(it.now()).toBe('high')
})

it('主页给平时回答选了一档：举手不用再选，在上的课马上生效；当场另选的优先', async () => {
  const it = await teaching()
  await it.answers('low')
  expect(await it.efforts()).toMatchObject({ now: 'Low', answers: true })
  await it.ask()
  expect(it.now()).toBe('low')
  await it.use(it.a, 'whiteboard_teach', ANSWER)
  expect(it.now()).toBe('high')
  await it.ask('max')
  expect(it.now()).toBe('max')
  await it.use(it.a, 'whiteboard_teach', ANSWER)
  expect(it.now()).toBe('high')
})

it('这门课他自己另换了模型：主页选的那一档不管它', async () => {
  const it = await teaching()
  await it.answers('low')
  await it.call(`${LECTURE}/continue`, { sessionId: KEY })
  it.change({ provider: 'kimi', model: 'k2', reasoningEffort: 'high' })
  it.select.mockClear()
  expect((await it.efforts()).now).toBe('High')
  await it.ask()
  expect(it.select).not.toHaveBeenCalled()
})

it('在上的课，主页换了模型就举手：列的是新模型的等级，回答和后面备课都用新的', async () => {
  const it = await teaching({ provider: 'old', model: 'plain' })
  await it.answers('low')
  expect(await it.efforts()).toMatchObject({ now: 'Low', answers: true })
  await it.ask()
  expect(it.pick()).toEqual({ ...USUAL, reasoningEffort: 'low' })
  await it.use(it.a, 'whiteboard_teach', ANSWER)
  expect(it.pick()).toEqual(USUAL)
})

it('举手还没答完又换了模型：不再换回旧的那个', async () => {
  const it = await teaching()
  await it.ask('max')
  await it.answers('low', 'k4')
  await it.ask()
  expect(it.pick()).toEqual({ provider: 'kimi', model: 'k4', reasoningEffort: 'low' })
  await it.use(it.a, 'whiteboard_teach', { ...ANSWER, replyTo: ['q1', 'q2'] })
  expect(it.pick()).toEqual({ provider: 'kimi', model: 'k4', reasoningEffort: 'high' })
})

it('他写的答案：回应时用平时回答那一档，回应完换回来；一直没回应，轮到备课也换回来', async () => {
  const it = await teaching()
  await it.answers('low')
  const written = async (title: string): Promise<void> => {
    await it.use(it.a, 'whiteboard_teach', { kind: 'lesson', title, steps: [{ say: '想一想', do: { type: 'ask', question: `${title}为什么？` } }], covers: [1] })
    const id = (await it.board()).segments.at(-1)!.id
    expect((await it.call(`${LECTURE}/reply`, { sessionId: KEY, segmentId: id, text: '因为越来越近' })).status).toBe(200)
  }
  it.a.steer.mockClear()
  await written('第一问')
  expect(it.now()).toBe('low')
  expect(it.select.mock.invocationCallOrder[0]!).toBeLessThan(it.a.steer.mock.invocationCallOrder[0]!)
  await it.use(it.a, 'whiteboard_teach', { ...ANSWER, title: '说得对' })
  expect(it.now()).toBe('high')
  await written('第二问')
  expect(it.now()).toBe('low')
  await it.call(`${LECTURE}/continue`, { sessionId: KEY })
  expect(it.now()).toBe('high')
})

it('换他来讲：听的时候用平时回答那一档，听完换回来', async () => {
  const it = await teaching()
  await it.answers('low')
  expect((await it.call(`${LECTURE}/retell`, { sessionId: KEY, lines: [{ text: '极限就是越来越近' }] })).status).toBe(200)
  expect(it.now()).toBe('low')
  await it.use(it.a, 'whiteboard_listen', { marks: [{ line: 1, heard: 'right' }], say: '讲得对。' })
  expect(it.now()).toBe('high')
})
