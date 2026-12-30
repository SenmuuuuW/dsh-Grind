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
