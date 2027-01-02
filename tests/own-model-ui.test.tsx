// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { ModelButton } from '../src/client/study/model.js'
import { setLocale } from '../src/client/text.js'
import type { ModelChoices, OwnModel } from '../src/model/own-model.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const K3: OwnModel = { provider: 'kimi', model: 'k3', name: 'Kimi K3' }
const CHOICES: ModelChoices = {
  own: null, gone: false, dsh: { name: 'Flash' },
  groups: [
    { id: 'ds', name: 'DeepSeek', models: [{ id: 'flash', name: 'Flash', efforts: [] }] },
    { id: 'kimi', name: 'Kimi', models: [{ id: 'k3', name: 'Kimi K3', efforts: [{ id: 'high', name: 'High' }, { id: 'max', name: 'Max' }] }] },
  ],
}
let choices: ModelChoices | null
let own: OwnModel | null
let posted: unknown[]
let refuse: string | undefined
const root = { current: createRoot(document.createElement('div')) }

beforeEach(async () => {
  setLocale('zh');
  [choices, own, posted, refuse] = [CHOICES, null, [], undefined]
  HTMLDialogElement.prototype.showModal = function () { this.open = true }
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')) }
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      const body = JSON.parse(String(init.body)) as { own: OwnModel | null }
      posted.push(body.own)
      if (refuse) return Response.json({ ok: false, error: { code: refuse } }, { status: 409 })
      own = body.own && { ...body.own, name: body.own.model === 'k3' ? 'Kimi K3' : 'Flash' }
      return Response.json({ ok: true, own })
    }
    if (url.endsWith('/choices')) return choices ? Response.json({ ok: true, ...choices, own }) : Response.json({ ok: false }, { status: 500 })
    return Response.json({ ok: true, own })
  }))
  root.current = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(async () => { await act(async () => root.current.unmount()); document.body.replaceChildren(); vi.unstubAllGlobals() })

const $ = <T extends HTMLElement>(selector: string): T => { const el = document.querySelector<T>(selector); if (!el) throw new Error(`no ${selector}`); return el }
const show = () => act(async () => root.current.render(<ModelButton />))
const open = () => act(async () => $('[data-dt2-action="model"]').click())
const choose = async (name: string, value: string): Promise<void> => {
  await act(async () => { $(`[data-dt2-input="${name}"]`).click() })
  await act(async () => {
    const opt = [...document.querySelectorAll<HTMLButtonElement>('[role="option"]')].find((el) => el.dataset.value === value)
    if (!opt) throw new Error(`no option ${value}`)
    opt.click()
  })
}
const labelOf = (name: string): string => $(`[data-dt2-input="${name}"] .dt2-sel-val`).textContent ?? ''
const valueOf = (name: string): string => $(`[data-dt2-input="${name}"]`).dataset.value ?? ''
const at = (provider: string, model: string): string => JSON.stringify([provider, model])

it('选一个就存上，再选档位；换模型时档位回到默认；能改回跟着 DSH（且无原生 select）', async () => {
  await show()
  expect($('[data-dt2-action="model"]').textContent).toBe('模型：跟着 DSH')
  await open()
  expect(document.querySelector('select')).toBeNull()
  expect(labelOf('model')).toBe('跟着 DSH（现在是 Flash）')
  expect(document.querySelector('[data-dt2-input="effort"]')).toBeNull()

  await choose('model', at('kimi', 'k3'))
  await choose('effort', 'max')
  expect($('[role="status"]').textContent).toBe('已经换好了。')
  expect($('[data-dt2-action="model"]').textContent).toBe('模型：Kimi K3')
  await choose('model', at('ds', 'flash'))
  await choose('model', '')
  expect(posted).toEqual([{ provider: 'kimi', model: 'k3' }, { provider: 'kimi', model: 'k3', reasoningEffort: 'max' }, { provider: 'ds', model: 'flash' }, null])
  expect($('[data-dt2-action="model"]').textContent).toBe('模型：跟着 DSH')
})

it('排课备课和平时回答分开选，改一项不动另一项；跟着 DSH 时说清要先选模型', async () => {
  await show()
  await open()
  expect($('.dt2-model').textContent).toContain('先在上面单独选一个模型')
  await choose('model', at('kimi', 'k3'))
  expect(labelOf('answer-effort')).toBe('和排课、备课一样')
  await choose('effort', 'max')
  await choose('answer-effort', 'high')
  expect(posted.at(-1)).toEqual({ provider: 'kimi', model: 'k3', reasoningEffort: 'max', answerEffort: 'high' })
  await choose('effort', '')
  expect(posted.at(-1)).toEqual({ provider: 'kimi', model: 'k3', answerEffort: 'high' })
  await choose('answer-effort', '')
  expect(posted.at(-1)).toEqual({ provider: 'kimi', model: 'k3' })
})

it('选过的用不了了，写明是哪一个，让他换', async () => {
  own = { ...K3, provider: 'left' }
  choices = { ...CHOICES, gone: true }
  await show()
  await open()
  expect(labelOf('model')).toBe('Kimi K3（现在用不了）')
  expect($('[role="status"]').textContent).toContain('请换一个')
  await choose('model', at('ds', 'flash'))
  expect($('[role="status"]').textContent).toBe('已经换好了。')
})

it('没读到、没存上都说出来，能再试', async () => {
  choices = null
  await show()
  await open()
  expect($('[role="status"]').textContent).toBe('没读到有哪些模型。')
  choices = CHOICES
  await act(async () => $('.dt2-model > .dt2-btn').click())
  refuse = 'internal'
  await choose('model', at('kimi', 'k3'))
  expect($('[role="status"]').textContent).toBe('没存上，请再选一次。')
  expect(valueOf('model')).toBe('')
})

it('支持在弹窗里切换底层外部 Agent CLI 后端并保存自定义模型与档位', async () => {
  let currentBackend: { id: string; model?: string; effort?: string } = { id: 'dsh' }
  const backendPosts: unknown[] = []
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith('/backend/choices')) {
      return Response.json({
        ok: true,
        current: currentBackend,
        backends: [
          { id: 'dsh', name: 'DSH', command: 'dsh', available: true, supportsEffort: true, supportsResume: true },
          { id: 'claude-code', name: 'Claude Code CLI', command: 'claude', available: true, version: '2.1.0', supportsEffort: true, supportsResume: true },
          { id: 'codex', name: 'Codex CLI', command: 'codex', available: false, supportsEffort: true, supportsResume: true },
        ],
      })
    }
    if (url.endsWith('/backend')) {
      if (init?.method === 'POST') {
        const body = JSON.parse(String(init.body)) as { backend: { id: string; model?: string; effort?: string } }
        backendPosts.push(body.backend)
        currentBackend = body.backend
      }
      return Response.json({ ok: true, current: currentBackend })
    }
    if (url.endsWith('/choices')) return Response.json({ ok: true, ...CHOICES, own })
    return Response.json({ ok: true, own })
  }))

  await show()
  await open()
  expect(labelOf('backend')).toBe('DSH 内置 Agent')

  await choose('backend', 'claude-code')
  expect(backendPosts).toEqual([{ id: 'claude-code' }])
  expect($('[data-dt2-action="model"]').textContent).toBe('模型：Claude Code CLI')
  expect(document.querySelector('[data-dt2-input="model"]')).toBeNull()

  await choose('backend-effort', 'high')
  await act(async () => { $('[data-dt2-action="save-backend"]').click() })
  expect(backendPosts.at(-1)).toEqual({ id: 'claude-code', effort: 'high' })

  await choose('backend', 'dsh')
  expect($('[data-dt2-action="model"]').textContent).toBe('模型：跟着 DSH')
})
