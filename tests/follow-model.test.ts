/** 在上的课跟着换模型：主页另选了，或者 DSH 的默认换了，下一次叫导师就用新的。DSH 的模型服务是假的。 */
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'

import { promptSession } from '../src/host/tutor/prompt.js'
import type { ModelPick } from '../src/model/own-model.js'
import { start } from './course-flow.js'

const FLASH: ModelPick = { provider: 'deepseek', model: 'flash', reasoningEffort: 'high' }
const PRO: ModelPick = { provider: 'deepseek', model: 'pro', reasoningEffort: 'high' }
const KIMI: ModelPick = { provider: 'kimi', model: 'k3' }

/** 一门在上的课，它自己的对话用着 `current`；DSH 的默认是 `usual`。 */
async function going(current: ModelPick, usual: ModelPick, dir?: string) {
  const it = await start('long', dir)
  const providers = [{ id: 'deepseek' }, { id: 'kimi' }]
  it.ctx.provide('llm' as never, {
    listProviders: () => providers, listModels: async () => [],
    resolveModelInfo: async () => ({ reasoning: { efforts: [{ id: 'low' }, { id: 'high' }] } }),
  } as never)
  it.ctx.provide('agentDefaultModel' as never, { currentSelection: () => usual } as never)
  const select = vi.fn((next: ModelPick) => { current = next })
  Object.assign(it.a, { model: { current: () => current, select } })
  return {
    ...it, providers, select, now: () => current,
    /** 他在这门课的对话里自己换。 */
    change: (next: ModelPick) => { current = next }, dsh: (next: ModelPick) => { usual = next },
    own: async (own: ModelPick | null) => { expect((await it.call('/diagnostic-tutor/study/model', { own })).status).toBe(200) },
    /** 点「再叫一次导师」。 */
    again: async () => { it.a.steer.mockClear(); it.a.followup.mockClear(); await it.post('/nudge'); expect(it.a.steer.mock.calls.length + it.a.followup.mock.calls.length).toBe(1) },
    kept: async () => JSON.parse(await readFile(join(it.root, 'diagnostic-tutor', 'followed.json'), 'utf8')) as Record<string, unknown>,
  }
}

it('以前开的课，原来的模型用不下去了：换 DSH 的默认，或者在主页另选，再叫一次就用新的', async () => {
  const it = await going(KIMI, FLASH)
  await it.again()
  expect(it.now()).toEqual(FLASH)
  await it.own(PRO)
  await it.again()
  expect(it.now()).toEqual(PRO)
  // 改回跟着 DSH，也跟着回去
  await it.own(null)
  await it.again()
  expect(it.now()).toEqual(FLASH)
})

it('先换好，再叫导师；没换过就不动它', async () => {
  const it = await going(FLASH, FLASH)
  await it.again()
  expect(it.select).not.toHaveBeenCalled()
  it.dsh(PRO)
  await it.again()
  expect(it.select.mock.invocationCallOrder[0]!).toBeLessThan((it.a.steer.mock.invocationCallOrder[0] ?? it.a.followup.mock.invocationCallOrder[0])!)
  await it.again()
  expect(it.select).toHaveBeenCalledTimes(1)
})

it('他在这门课的对话里自己换过：用他换的，重开 DSH 也一样，直到主页又另选', async () => {
  const it = await going(FLASH, FLASH)
  await it.own(PRO)
  await it.again()
  it.change(KIMI)
  await it.again()
  expect(it.now()).toEqual(KIMI)
  await vi.waitFor(async () => expect(await it.kept()).toEqual({ a: PRO }))
  await it.stop()

  const later = await going(KIMI, FLASH, it.root)
  await later.again()
  expect(later.now()).toEqual(KIMI)
  await later.own({ ...PRO, reasoningEffort: 'low' })
  await later.again()
  expect(later.now()).toEqual({ ...PRO, reasoningEffort: 'low' })
})

it('新选的那一家没接上：先用着原来的，接上了再换', async () => {
  const it = await going(FLASH, KIMI)
  const kimi = it.providers.pop()!
  await it.again()
  expect(it.now()).toEqual(FLASH)
  it.providers.push(kimi)
  await it.again()
  expect(it.now()).toEqual(KIMI)
})

it('以前的「复习考试」也一样：先跟着换，再叫导师', async () => {
  const it = await going(FLASH, FLASH)
  it.a.followup.mockClear()
  const follow = vi.fn()
  expect(promptSession(it.ctx, 'a', '接着出题', undefined, { follow }).prompted).toBe(true)
  expect(follow).toHaveBeenCalledWith('a')
  expect(follow.mock.invocationCallOrder[0]!).toBeLessThan(it.a.followup.mock.invocationCallOrder[0]!)
})
