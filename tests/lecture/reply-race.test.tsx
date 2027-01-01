// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

import type { LectureApi, StateReply } from '../../src/client/lecture/api.js'
import { setBoardPrefs } from '../../src/client/lecture/prefs.js'
import { Stage } from '../../src/client/lecture/views/stage.js'
import { setLocale } from '../../src/client/text.js'
import type { Cursor, LectureView } from '../../src/model/lecture/types.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const ASK: LectureView = {
  lecture: { v: 1, sessionId: 's', topic: '极限', locale: 'zh', createdAt: '2027-01-01T00:00:00.000Z' },
  segments: [{ v: 1, id: 's1', sessionId: 's', seq: 1, kind: 'lesson', title: '极限', createdAt: '2027-01-01T00:00:00.000Z', steps: [{ say: '选一个', do: { type: 'ask', question: '哪个对？', options: ['甲', '乙'] } }] }],
}
let root: Root
const wait = (ms: number): Promise<void> => act(async () => { await new Promise((done) => { setTimeout(done, ms) }) })

beforeEach(() => {
  setLocale('zh'); setBoardPrefs({ sound: false })
  Element.prototype.scrollTo = () => {}
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }))
})
afterEach(async () => { await act(async () => root.unmount()); setBoardPrefs({ sound: true }); vi.unstubAllGlobals(); document.body.innerHTML = '' })

it('题目没念完就选好了：进度后发先回，答案也不会丢', async () => {
  let view = ASK
  const cursors: Cursor[] = []
  let answered: () => void = () => undefined
  const now = (): StateReply => ({ view, tutorRunning: false })
  const api = {
    state: async () => now(), start: async () => now(), more: async () => now(), guess: async () => now(), anchor: async () => now(), question: async () => now(),
    cursor: async (cursor: Cursor) => { cursors.push(cursor); return now() },
    reply: (_id: string, text: string | null) => new Promise<StateReply>((done) => {
      answered = () => { view = { ...ASK, segments: [{ ...ASK.segments[0]!, reply: text, repliedAfter: 1 }] }; done(now()) }
    }),
  } as unknown as LectureApi
  const host = document.createElement('div')
  document.body.append(host)
  await act(async () => { root = createRoot(host); root.render(<Stage api={api} />); await new Promise((done) => { setTimeout(done, 0) }) })
  await act(async () => { document.querySelector<HTMLElement>('[data-dt2-wb-act="play"]')!.click() })
  await wait(50)
  await act(async () => { document.querySelectorAll<HTMLElement>('[data-dt2-wb-ask="open"] button')[1]!.click() })
  const sent = cursors.length
  for (let i = 0; i < 60 && cursors.length === sent; i += 1) await wait(100)
  expect(cursors.length).toBeGreaterThan(sent)
  await act(async () => { answered(); await new Promise((done) => { setTimeout(done, 0) }) })
  expect(document.querySelector('[data-dt2-wb-ask="open"]')).toBeNull()
}, 20_000)
