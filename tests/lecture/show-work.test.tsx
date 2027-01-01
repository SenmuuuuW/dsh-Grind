// @vitest-environment jsdom
/** 「写给导师看」：题目和写的地方在一起，提问用的那几排先收起来。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import { LecturePlayer } from '../../src/client/lecture/player.js'
import { Controls } from '../../src/client/lecture/views/controls.js'
import { setLocale } from '../../src/client/text.js'
import type { Segment } from '../../src/model/lecture/types.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
const part = { v: 1, id: 's1', sessionId: 'a', seq: 1, kind: 'lesson', title: '段', createdAt: '', wonder: ['为什么会放大？'], steps: [{ say: '镜片不换，蜡烛挪到 5 cm。轮到你算：像在哪一侧？' }, { say: '答案在后面。' }] } as unknown as Segment
let root: Root
let host: HTMLElement
beforeEach(() => { setLocale('zh'); host = document.body.appendChild(document.createElement('div')); root = createRoot(host) })
afterEach(() => { act(() => root.unmount()); host.remove() })

describe('写给导师看', () => {
  it('题目还在，不冒出「哪里没听懂」和现成的问话；举手提问照旧', async () => {
    const player = new LecturePlayer()
    player.load([part]); player.play(); player.skip()
    const sent: string[] = []
    const draw = (): void => act(() => root.render(<Controls player={player} view={player.getView()} tutorRunning={false} listen="mute" locale="zh" question="typing" onPlay={() => undefined} onListen={() => undefined} onMore={() => undefined} onAsk={async (text) => { sent.push(text) }} />))
    const press = (which: string): void => { act(() => host.querySelector<HTMLButtonElement>(`[data-dt2-wb-act="${which}"]`)!.click()); draw() }
    draw(); press('show-work')
    expect(host.querySelector('.dt2-wb-caption')!.textContent).toContain('轮到你算：像在哪一侧？')
    expect(host.querySelector('textarea')!.placeholder).toBe('写到哪算哪，卡在哪一步也写上')
    expect(host.querySelector('[data-dt2-wb-wonder], .dt2-wb-ways')).toBeNull()
    act(() => player.resume()); draw(); press('interrupt')
    expect(host.querySelector('textarea')!.placeholder).toBe('哪里没听懂？')
    expect(host.querySelector('.dt2-wb-ways')).not.toBeNull()
  })
})
