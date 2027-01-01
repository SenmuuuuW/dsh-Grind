// @vitest-environment jsdom
/** 白板上坏了一张图，别的照样在、课照样往下听；「圈一下」按 Esc 能退出来。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import { httpApi } from '../src/client/lecture/api.js'
import { Stage } from '../src/client/lecture/views/stage.js'
import { Whole } from '../src/client/study/study-board.js'
import { setLocale } from '../src/client/text.js'

let bad = true
vi.mock('../src/client/lecture/views/bars.js', () => ({ BarsCard: () => { if (bad) throw new Error('odd numbers'); return <p>柱子</p> } }))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const VIEW = {
  lecture: { sessionId: 's', topic: '极限', locale: 'zh', createdAt: '2026-12-28T00:00:00.000Z' },
  segments: [{ id: 's1', seq: 1, kind: 'lesson', title: '极限', steps: [
    { say: '看这里', do: { type: 'write', id: 'n', text: '越来越近' } }, { say: '比一比', do: { type: 'bars', id: 'b', bars: [{ label: '甲', value: 1 }, { label: '乙', value: 2 }] } }, { say: '就这样', do: { type: 'write', id: 'm', text: '但是到不了' } },
  ] }],
}
let root: Root
const find = <T extends HTMLElement>(selector: string): T | null => document.querySelector<T>(selector)
const settle = (): Promise<void> => act(async () => { await new Promise((done) => { setTimeout(done, 0) }) })
const press = async (selector: string): Promise<void> => { await act(async () => { find(selector)!.click() }); await settle() }

beforeEach(() => {
  bad = true
  setLocale('zh')
  Element.prototype.scrollTo = () => {}
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify({ ok: true, view: VIEW, tutorRunning: false }), { headers: { 'content-type': 'application/json' } })))
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.innerHTML = '' })

it('一张图画不出来，只少那一张，后面的照讲', async () => {
  const api = httpApi('s')
  await act(async () => { root.render(<Stage api={api} />) })
  await settle()
  await press('[data-dt2-wb-act="play"]')
  await press('[data-dt2-wb-act="skip"]')
  expect(find('[data-dt2-wb-broken]')!.textContent).toBe('这一步少了画面。')
  await press('[data-dt2-wb-act="skip"]')
  const board = find('[data-dt2-wb-board]')!.textContent
  expect(board).toContain('越来越近')
  expect(board).toContain('但是到不了')
})

it('圈一下：还没圈就按 Esc，回到刚才讲的地方', async () => {
  bad = false
  const api = httpApi('s')
  await act(async () => { root.render(<Stage api={api} />) })
  await settle()
  await press('[data-dt2-wb-act="play"]')
  await press('[data-dt2-wb-act="circle"]')
  expect(find('[data-dt2-wb-question="circle"]')).not.toBeNull()
  // 点的那个按钮没了，焦点在页面上
  await act(async () => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })) })
  expect(find('[data-dt2-wb-question]')).toBeNull()
})

it('整块画不出来：说一声，点「重试」再画', async () => {
  const Odd = () => { if (bad) throw new Error('odd'); return <p>回来了</p> }
  await act(async () => { root.render(<Whole><Odd /></Whole>) })
  expect(document.body.textContent).toContain('白板没打开')
  bad = false
  await press('[data-dt2-action="draw-again"]')
  expect(document.body.textContent).toContain('回来了')
})
