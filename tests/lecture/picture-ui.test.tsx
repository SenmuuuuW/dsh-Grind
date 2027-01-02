// @vitest-environment jsdom
/** 网上配图的界面：去哪里找由学习者选，没钥匙选不了收费的；贴上去的图能圈、能看大图、写着来自哪里。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Picture } from '../../src/model/lecture/types.js'
import type { Course } from '../../src/model/course/types.js'
import { PictureNow, Ways } from '../../src/client/course/ways.js'
import type { Item } from '../../src/client/lecture/fold.js'
import type { LecturePlayer } from '../../src/client/lecture/player.js'
import { providePictures, resetPicturesForTests } from '../../src/client/lecture/pictures.js'
import { PictureCard } from '../../src/client/lecture/views/picture.js'
import { setLocale } from '../../src/client/text.js'

let root: Root
beforeEach(() => { document.body.innerHTML = '<div id="here"></div>'; root = createRoot(document.getElementById('here')!); setLocale('zh') })
afterEach(() => { act(() => root.unmount()); resetPicturesForTests(); vi.unstubAllGlobals() })
const one = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!
const click = async (selector: string): Promise<void> => { await act(async () => { one(selector).click() }) }

describe('去哪里找', () => {
  const show = async (web: boolean): Promise<string[]> => {
    const asked: string[] = []
    let source = 'wiki'
    vi.stubGlobal('fetch', async (url: string, init?: RequestInit) => {
      const path = new URL(url, 'http://dsh').pathname.split('/').at(-1)!
      if (init?.method === 'POST') { asked.push(path); source = path }
      return Response.json({ ok: true, source, web })
    })
    await act(async () => { root.render(<><PictureNow /><Ways course={{ id: 'c1' } as unknown as Course} /></>) })
    return asked
  }
  it('三种选一种，写着花不花钱；收起来的时候也看得到现在是哪种', async () => {
    const asked = await show(true)
    expect([...document.querySelectorAll('[data-dt2-ways="pictures"] [data-dt2-photos]')].map((el) => el.textContent)).toEqual(['不找', '维基百科', '全网（收费）'])
    expect(one('[data-dt2-ways="pictures"] p').textContent).toContain('不花钱')
    expect(one('[data-dt2-ways="pictures"] p').textContent).toContain('没连 VPN 无法使用')
    await click('[data-dt2-photos="web"]')
    expect(asked).toEqual(['web'])
    expect(one('[data-dt2-ways="pictures"] p').textContent).toMatch(/0\.005 元.*最多 6 次/)
    expect(one('[data-dt2-photos-now]').textContent).toBe('网上配图全网（收费）')
    await click('[data-dt2-photos="off"]')
    expect(one('[data-dt2-photos="off"]').getAttribute('aria-pressed')).toBe('true')
  })
  it('没登录 DeepSeek 点「全网」：不换，告诉他要先做什么', async () => {
    const asked = await show(false)
    await click('[data-dt2-photos="web"]')
    expect(asked).toEqual([])
    expect(one('[data-dt2-photos="wiki"]').getAttribute('aria-pressed')).toBe('true')
    expect(one('[data-dt2-ways="pictures"] [role="status"]').textContent).toContain('登录 DeepSeek')
  })
  it('没有后台就不列这一行', async () => {
    vi.stubGlobal('fetch', async () => { throw new Error('offline') })
    await act(async () => { root.render(<><PictureNow /><Ways course={{ id: 'c1' } as unknown as Course} /></>) })
    expect(document.querySelector('[data-dt2-ways="pictures"], [data-dt2-photos-now]')).toBeNull()
  })
})

describe('贴在白板上', () => {
  const PICK = 'p0123456789-960x640'
  const photo: Picture = { title: 'Fringes', by: 'Ann', license: 'CC0', page: 'https://commons.wikimedia.org/wiki/File:Fringes.jpg', src: 'data:image/png;base64,iVBORw0KGgo=' }
  /** 每一步都演完了的播放器。 */
  const player = { onFrame: () => () => undefined, elapsedOf: () => Infinity, durationOf: () => 1 } as unknown as LecturePlayer
  const show = (picture: Picture, note?: string): void => {
    providePictures({ [PICK]: picture })
    const mark = { type: 'mark' as const, target: 'f1', snippet: '亮纹', style: 'circle' as const, area: { x: 10, y: 20, w: 30, h: 20 }, ...(note ? { note } : {}) }
    const item: Extract<Item, { kind: 'picture' }> = { kind: 'picture', beat: 0, action: { type: 'picture', id: 'f1', pick: PICK, label: '上面关一条缝，下面两条都开' }, marks: [{ beat: 1, at: 's1:1', action: mark }] } as never
    act(() => { root.render(<PictureCard item={item} player={player} width={640} />) })
  }
  it('圈出导师说的那一块，旁边写字；点「看大图」打开，点一下收起来', () => {
    const [open, close] = [vi.fn(), vi.fn()]
    Object.assign(HTMLDialogElement.prototype, { showModal: open, close })
    show(photo, '两条都开')
    expect(document.querySelectorAll('.dt2-wb-photo-frame .dt2-wb-area')).toHaveLength(1)
    expect(one('.dt2-wb-photo-frame').textContent).toContain('两条都开')
    act(() => one('[data-dt2-photo-act="large"]').click())
    expect(open).toHaveBeenCalledOnce()
    act(() => one('.dt2-wb-photo-large').click())
    expect(close).toHaveBeenCalledOnce()
  })
  it('全网搜来的写着来自哪个网站；没跟着文件走的，说清楚去哪看', () => {
    show({ ...photo, license: '', by: '', site: 'Example 大学' })
    expect(one('.dt2-wb-photo small').textContent).toBe('看大图 · 来自 Example 大学 · 出处')
    show({ ...photo, license: '', by: '', site: 'Example 大学', src: '' })
    expect(one('.dt2-wb-photo-frame').textContent).toContain('没有跟着文件走')
    expect(document.querySelector('[data-dt2-photo-act="large"], .dt2-wb-area')).toBeNull()
  })
})
