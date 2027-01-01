// @vitest-environment jsdom
/** 面板默认收起时必须零请求；点开后才去读列表，并在无设计时显示新建表单。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'

import { AdvancedPanel } from '../src/client/advanced/panel.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

it('默认收起不发请求；点开后才加载设计列表，且新建表单不调用模型', async () => {
  const send = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input)
    if (url.endsWith('/diagnostic-tutor/advanced/designs')) return Response.json({ ok: true, designs: [] })
    if (url.endsWith('/diagnostic-tutor/advanced/books')) return Response.json({ ok: true, books: [] })
    if (url.endsWith('/diagnostic-tutor/study/topics')) return Response.json({ ok: true, topics: [] })
    return Response.json({ ok: false, error: { code: 'not-found', message: 'unexpected call' } }, { status: 404 })
  })
  vi.stubGlobal('fetch', send)
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  try {
    await act(async () => root.render(<AdvancedPanel seedTopic="示例主题" seedKind="short" />))
    const panel = document.querySelector('[data-adv-root="panel"]')
    expect(panel).not.toBeNull()
    expect(panel?.getAttribute('data-open')).toBe('false')
    expect(document.body.textContent).toContain('深度学习设计（可选）')
    expect(document.body.textContent).not.toContain('资料与上传建议')
    expect(send).not.toHaveBeenCalled()

    const head = document.querySelector<HTMLButtonElement>('.dt2-adv-head')!
    await act(async () => {
      head.click()
      await new Promise((resolve) => setTimeout(resolve, 0))
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(panel?.getAttribute('data-open')).toBe('true')
    expect(send).toHaveBeenCalledTimes(3)
    expect(send.mock.calls.map((call) => String(call[0])).some((url) => url.includes('/diagnostic-tutor/advanced/designs'))).toBe(true)
    expect(document.body.textContent).toContain('新建一个学习设计')
    const input = document.querySelector<HTMLInputElement>('.dt2-adv-panel input[type="text"]')
    expect(input?.value).toBe('示例主题')
  } finally {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
  }
})

it('资料超过 10 份时弹出选择，选择只用前 10 份后会保存选择', async () => {
  const materials = Array.from({ length: 11 }, (_, i) => ({
    id: `m${i + 1}`, name: `资料${i + 1}.md`, role: 'notes', text: '资料正文', chars: 4, addedAt: '2026-12-29T00:00:00.000Z',
  }))
  let design: Record<string, unknown> = {
    id: 'a1', topic: '资料提示测试', kind: 'short', locale: 'zh', createdAt: '2026-12-29T00:00:00.000Z', updatedAt: '2026-12-29T00:00:00.000Z',
    stage: 'materials', materials, gaps: [], research: [],
  }
  const send = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input)
    if (url.endsWith('/diagnostic-tutor/advanced/designs')) return Response.json({ ok: true, designs: [{ id: 'a1', topic: '资料提示测试', kind: 'short', stage: 'materials', updatedAt: '2026-12-29T00:00:00.000Z', hasBlueprint: false }] })
    if (url.endsWith('/diagnostic-tutor/advanced/books')) return Response.json({ ok: true, books: [] })
    if (url.endsWith('/diagnostic-tutor/study/topics')) return Response.json({ ok: true, topics: [] })
    if (url.includes('/diagnostic-tutor/advanced/design?')) return Response.json({ ok: true, design })
    if (url.endsWith('/diagnostic-tutor/advanced/material-scope')) {
      const body = JSON.parse(String(init?.body ?? '{}')) as { mode: 'all' | 'first10' }
      design = { ...design, materialSelection: body.mode }
      return Response.json({ ok: true, design })
    }
    return Response.json({ ok: false, error: { code: 'not-found', message: 'unexpected call' } }, { status: 404 })
  })
  vi.stubGlobal('fetch', send)
  const root = createRoot(document.body.appendChild(document.createElement('div')))
  try {
    await act(async () => root.render(<AdvancedPanel seedTopic="示例主题" seedKind="short" />))
    const head = document.querySelector<HTMLButtonElement>('.dt2-adv-head')!
    await act(async () => {
      head.click()
      await new Promise((resolve) => setTimeout(resolve, 0))
      await new Promise((resolve) => setTimeout(resolve, 0))
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    const dialog = document.querySelector('[aria-label="资料超过十份，选择参与范围"]')
    expect(dialog).not.toBeNull()
    expect(document.body.textContent).toContain('资料超过 10 份，要全部读完吗？')
    const firstTen = Array.from(dialog!.querySelectorAll('button')).find((button) => button.textContent?.includes('只用前 10 份')) as HTMLButtonElement
    expect(firstTen).toBeDefined()
    await act(async () => {
      firstTen.click()
      await new Promise((resolve) => setTimeout(resolve, 0))
      await new Promise((resolve) => setTimeout(resolve, 0))
    })
    expect(document.querySelector('[aria-label="资料超过十份，选择参与范围"]')).toBeNull()
    expect(send.mock.calls.some(([url, init]) => String(url).endsWith('/material-scope') && String(init?.body).includes('"mode":"first10"'))).toBe(true)
    expect(document.body.textContent).not.toContain('资料超过 10 份，要全部读完吗？')
  } finally {
    await act(async () => root.unmount())
    vi.unstubAllGlobals()
  }
})
