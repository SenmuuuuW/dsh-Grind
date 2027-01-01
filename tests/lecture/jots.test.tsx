/**
 * 在白板上写写画画：写在哪、换了宽度和字号还对不对得上、画完存不存、擦和撤销、打字、只看的那一遍。
 * 这里没有真的排版，位置是写死的；真的用鼠标画，在 `tools/e2e/jot-walk.mjs` 里。
 */
// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { circleZh } from '../../src/client/lecture/circle-text.js'
import { jotEn, jotZh } from '../../src/client/lecture/jot-text.js'
import { litAt, sameSpot, shownOn, spotAt, strokeAt, thin } from '../../src/client/lecture/jot/place.js'
import { ApiError } from '../../src/client/request.js'
import { Stage } from '../../src/client/lecture/views/stage.js'
import { setLocale } from '../../src/client/text.js'
import { JotSchema } from '../../src/model/lecture/jots.js'
import type { Jot, StrokeJot } from '../../src/model/lecture/jots.js'
import { withJots } from '../../src/model/lecture/jots-limits.js'
import type { LectureApi, StateReply } from '../../src/client/lecture/api.js'
import type { Dot } from '../../src/client/lecture/circle/shape.js'
import type { LectureView, Segment } from '../../src/model/lecture/types.js'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

/** 元素摆在哪，写在 `data-box` 里：x y w h。 */
let rects: ReturnType<typeof vi.spyOn>
beforeEach(() => {
  rects = vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const [x = 0, y = 0, w = 0, h = 0] = (this.getAttribute('data-box') ?? '0 0 0 0').split(' ').map(Number)
    return { left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, x, y, toJSON: () => ({}) } as DOMRect
  })
})
afterEach(() => { rects.mockRestore(); document.body.innerHTML = '' })

const put = (html: string): HTMLElement => { const el = document.createElement('div'); el.innerHTML = html; document.body.append(el); return el }
const letters = (text: string, x: number, y: number, size = 16, from = 0): string => `<div class="dt2-wb-line" data-box="${x} ${y} 400 24"><span class="dt2-wb-line-body">${[...text].map((ch, i) => `<span data-u="${from + i}" class="dt2-wb-on" data-box="${x + i * size} ${y} ${size} ${size * 1.25}">${ch}</span>`).join('')}</span></div>`
const note = (size: number, x = 100): string => `<div class="dt2-wb-item" data-at="s1:0" data-box="${x} 100 400 60" style="font-size:${size}px"><div class="dt2-wb-note">${letters('先发地址再回数据', x, 100, size)}</div></div>`
const flow = (scale: number, gap: number): string => `<div class="dt2-wb-item" data-at="s1:1" data-box="100 200 400 200"><figure class="dt2-wb-figure"><svg viewBox="0 0 400 200" data-box="100 200 ${400 * scale} ${200 * scale}">
  <g data-node="cpu" data-box="${100 + 20 * scale} ${200 + 40 * scale} ${80 * scale} ${60 * scale}"></g><g data-node="ram" data-box="${100 + gap * scale} ${200 + 40 * scale} ${80 * scale} ${60 * scale}"></g></svg></figure></div>`
const across = (from: Dot, to: Dot, n = 20): Dot[] => Array.from({ length: n + 1 }, (_, i) => ({ x: from.x + ((to.x - from.x) * i) / n, y: from.y + ((to.y - from.y) * i) / n }))
const written = (sheet: Element, dots: readonly Dot[]): StrokeJot => {
  const place = spotAt(sheet, dots[Math.floor(dots.length / 2)]!)!
  return JotSchema.parse({ kind: 'pen', id: 'a', color: 'red', ...place.spot, dots: strokeAt(place.from, dots) }) as StrokeJot
}
const place = (sheet: Element, at: string, jot: Jot) => shownOn(sheet.querySelector(`[data-at="${at}"]`)!, [jot])[0]!
const ends = (sheet: Element, at: string, jot: Jot): Dot[] => { const one = place(sheet, at, jot); return one.kind === 'pen' ? [one.dots[0]!, one.dots.at(-1)!] : [] }

describe('写在哪', () => {
  it('写在字旁边：字号变大、位置挪了，还在那个字旁边', () => {
    const jot = written(put(note(16)), across({ x: 148, y: 122 }, { x: 180, y: 122 }))
    expect(jot).toMatchObject({ at: 's1:0', unit: 16 })
    expect(jot.on).toMatch(/^u[3-5]$/)
    const bigger = put(note(32, 300))
    // 原来在第 4～5 个字底下，现在还是第 4～5 个字底下（从这样板书的左上角量）
    expect(ends(bigger, 's1:0', jot)).toEqual([{ x: 96, y: 44 }, { x: 160, y: 44 }])
  })

  it('写在右边空白里：板书变宽了，还在板书右边，不会跑进板书里', () => {
    const jot = written(put(note(16)), across({ x: 560, y: 110 }, { x: 600, y: 110 }))
    expect(jot).toMatchObject({ side: 'right' })
    const wide = put(note(16).replace('data-box="100 100 400 60"', 'data-box="100 100 700 60"'))
    expect(ends(wide, 's1:0', jot)[0]!.x).toBe(760)
  })

  it('圈住流程图上的一个方框：图重新排过、放大了，圈还围着那个方框', () => {
    const sheet = put(flow(1, 300))
    const jot = written(sheet, across({ x: 395, y: 235 }, { x: 485, y: 305 }))
    expect(jot.on).toBe('n@ram')
    // 换了宽度：放大 1.2 倍，两个方框也离得更近
    const again = put(flow(1.2, 200))
    const [from, to] = ends(again, 's1:1', jot)
    expect(from).toEqual({ x: 200 * 1.2 - 6, y: 40 * 1.2 - 6 })
    expect(to).toEqual({ x: 200 * 1.2 + 85 * 1.2, y: 40 * 1.2 + 65 * 1.2 })
  })

  it('一个字分几笔写：后面几笔跟着第一笔的那一处', () => {
    const sheet = put(note(16))
    const { spot, from } = spotAt(sheet, { x: 150, y: 130 })!
    expect(sameSpot(sheet, spot)).toEqual(from)
    expect(sameSpot(put('<div></div>'), spot)).toBeNull()
  })

  it('荧光笔划过几个字，记的就是那几个字；划在空白处照原样留着', () => {
    const sheet = put(note(16))
    const lit = litAt(sheet, across({ x: 134, y: 111 }, { x: 162, y: 113 }), circleZh.spots)
    expect(lit).toEqual({ at: 's1:0', spots: ['u2-3'], words: '「地址」' })
    const bigger = put(note(32))
    const shown = shownOn(bigger.querySelector('[data-at]')!, [JotSchema.parse({ kind: 'lit', id: 'a', color: 'amber', ...lit })])[0]!
    expect(shown.kind === 'lit' && shown.boxes).toEqual([{ x: 62, y: 1.6, w: 68, h: 37.6 }])
    expect(litAt(sheet, across({ x: 300, y: 150 }, { x: 380, y: 150 }), circleZh.spots)).toBeNull()
    // 上下乱涂不是划重点
    expect(litAt(sheet, [...across({ x: 132, y: 80 }, { x: 140, y: 160 }), ...across({ x: 140, y: 160 }, { x: 150, y: 80 })], circleZh.spots)).toBeNull()
  })

  it('讲到的那样板书不在了，写在上面的先不画，也不报错', () => {
    const jot = written(put(note(16)), across({ x: 148, y: 122 }, { x: 180, y: 122 }))
    expect(shownOn(put('<div class="dt2-wb-item" data-at="s1:0" data-box="0 0 400 60"></div>').firstElementChild!, [jot])).toEqual([])
    expect(spotAt(put('<div></div>'), { x: 1, y: 1 })).toBeNull()
  })

  it('点很多的一笔会变少，头尾不变', () => {
    const many = across({ x: 0, y: 0 }, { x: 400, y: 0 }, 900)
    expect(thin(many)).toEqual([{ x: 0, y: 0 }, { x: 400, y: 0 }])
    const curly = Array.from({ length: 2000 }, (_, i) => ({ x: i, y: Math.sin(i) * 40 }))
    const flat = strokeAt({ x: 0, y: 0 }, curly)
    expect(flat.length).toBeLessThanOrEqual(800)
    expect(flat.slice(0, 2)).toEqual([0, 0])
  })
})

it('加、改、删一次算完；中英文的名字一样齐', () => {
  const one = (id: string, text: string): Jot => ({ kind: 'text', id, at: 's1:0', color: 'blue', unit: 16, x: 0, y: 0, text })
  expect(withJots([one('a', '1'), one('b', '2')], { put: [one('b', '改'), one('c', '3')], drop: ['a'] })).toEqual([one('b', '改'), one('c', '3')])
  expect(Object.keys(jotEn)).toEqual(Object.keys(jotZh))
})

const at = '2026-01-01T00:00:00.000Z'
const lesson: Segment = { v: 1, id: 's1', sessionId: 'x', seq: 1, kind: 'lesson', title: '变凉', createdAt: at, last: true, steps: [{ say: '先写下来。', do: { type: 'write', id: 'law', text: '咖啡 90 度\n房间 20 度' } }, { say: '再看一眼。' }, { say: '你来答。', do: { type: 'ask', question: '哪个凉得快？', options: ['热的', '温的'], answer: 0, why: '差得多。' } }] } as unknown as Segment

describe('上课时写', () => {
  let root: Root | undefined
  let kept: Jot[]
  let saves: number
  let replied: (string | null)[]
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    setLocale('zh')
    kept = []
    saves = 0
    replied = []
    Element.prototype.scrollTo = () => {}
    document.elementsFromPoint = (x, y) => [...document.querySelectorAll('[data-hit]')].filter((el) => { const [a = 0, b = 0, w = 0, h = 0] = el.getAttribute('data-hit')!.split(' ').map(Number); return x >= a && x <= a + w && y >= b && y <= b + h })
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }))
  })
  afterEach(() => { act(() => root?.unmount()); root = undefined; vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers() })

  const find = (selector: string): HTMLElement | null => document.querySelector(selector)
  const count = (selector: string): number => document.querySelectorAll(selector).length
  const press = (selector: string): Promise<void> => act(async () => { find(selector)!.click(); await Promise.resolve() })
  const pointer = (type: string, { x, y }: Dot, on = '.dt2-wb-line-body'): boolean => {
    const event = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 })
    Object.defineProperty(event, 'pointerId', { value: 1 })
    return find(on)!.dispatchEvent(event)
  }
  const draw = (dots: readonly Dot[], on?: string): Promise<void> => act(async () => {
    pointer('pointerdown', dots[0]!, on)
    for (const dot of dots.slice(1)) pointer('pointermove', dot, on)
    pointer('pointerup', dots.at(-1)!, on)
  })
  const rest = (ms = 700): Promise<void> => act(async () => { await vi.advanceTimersByTimeAsync(ms) })
  const type = (text: string): Promise<void> => act(async () => {
    const box = find('[data-jot-edit]') as HTMLTextAreaElement
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(box, text)
    box.dispatchEvent(new Event('input', { bubbles: true }))
  })

  async function open(jots?: LectureApi['jots'] | null, mode?: 'past' | 'done'): Promise<void> {
    const done = mode === 'done'
    const cursor = done ? { segmentId: 's1', step: 0 } : undefined
    const view: LectureView = { lecture: { v: 1, sessionId: 'x', topic: '咖啡', locale: 'zh', createdAt: at, cursor }, segments: [done ? { ...lesson, steps: lesson.steps.slice(0, 1) } : lesson] } as unknown as LectureView
    const now = (): StateReply => ({ view, tutorRunning: false })
    const api = {
      state: async () => now(), start: async () => now(), more: async () => now(), guess: async () => now(), reply: async (_id: string, text: string | null) => { replied.push(text); return now() }, anchor: async () => now(), cursor: async () => now(), question: async () => now(),
      ...(jots === null ? {} : { jots: jots ?? { load: async () => kept, save: async (change: { put: readonly Jot[]; drop: readonly string[] }) => { saves += 1; kept = withJots(kept, change) } } }),
    } as unknown as LectureApi
    const host = document.createElement('div')
    document.body.append(host)
    await act(async () => { root = createRoot(host); root.render(<Stage api={api} past={mode === 'past'} shareKey={done ? 'x' : undefined} />) })
    if (find('[data-dt2-wb-act="play"]')) await press('[data-dt2-wb-act="play"]')
    document.querySelectorAll('[data-at="s1:0"], .dt2-wb-board').forEach((el) => el.setAttribute('data-box', '0 0 600 400'))
    document.querySelectorAll('.dt2-wb-line').forEach((line, row) => {
      line.setAttribute('data-box', `0 ${row * 30} 400 24`)
      line.querySelectorAll('[data-u]').forEach((el, i) => { el.classList.add('dt2-wb-on'); el.setAttribute('data-box', `${i * 16} ${row * 30} 16 20`) })
    })
    Object.defineProperty(find('.dt2-wb-board'), 'clientWidth', { value: 600 })
  }
  const start = async (tool: string): Promise<void> => { await press('[data-dt2-wb-act="jot"]'); await press(`[data-dt2-jot="${tool}"]`) }

  it('画两笔，歇一下存一次；撤销一笔，存的也跟着少一笔', async () => {
    await open()
    expect(find('[data-dt2-jotbar]')).toBeNull()
    await start('pen')
    await draw(across({ x: 20, y: 200 }, { x: 90, y: 230 }))
    await draw(across({ x: 20, y: 240 }, { x: 90, y: 210 }))
    expect(count('.dt2-jots .dt2-jot-stroke[data-kind="pen"]')).toBe(2)
    expect(saves).toBe(0)
    await rest()
    expect([saves, kept.map(({ kind }) => kind)]).toEqual([1, ['pen', 'pen']])
    // 挨着写的两笔跟着同一处走
    expect(new Set(kept.map((jot) => 'on' in jot && jot.on)).size).toBe(1)
    await press('[data-dt2-jot="undo"]')
    await rest()
    expect([count('.dt2-jots .dt2-jot-stroke'), kept.length]).toEqual([1, 1])
  })

  it('荧光笔涂在字上；同样的字换个颜色再涂，是换颜色，不是叠两层', async () => {
    await open()
    await start('mark')
    await draw(across({ x: 50, y: 10 }, { x: 78, y: 11 }))
    await press('[data-dt2-jot-color="green"]')
    await draw(across({ x: 50, y: 10 }, { x: 78, y: 11 }))
    await rest()
    expect(kept).toMatchObject([{ kind: 'lit', color: 'green', words: '「90」' }])
  })

  it('橡皮划过去整笔擦掉，按下到松开算一步，一次撤销全回来', async () => {
    await open()
    await start('pen')
    await draw(across({ x: 20, y: 200 }, { x: 90, y: 200 }))
    await draw(across({ x: 20, y: 260 }, { x: 90, y: 260 }))
    document.querySelectorAll('.dt2-jots [data-jot]').forEach((el, i) => el.setAttribute('data-hit', `20 ${195 + i * 60} 70 10`))
    await press('[data-dt2-jot="erase"]')
    await draw(across({ x: 50, y: 180 }, { x: 50, y: 280 }))
    expect(count('.dt2-jots .dt2-jot-stroke')).toBe(0)
    await press('[data-dt2-jot="undo"]')
    expect(count('.dt2-jots .dt2-jot-stroke')).toBe(2)
  })

  it('点空白处打字，公式排成公式；点别处就写好，不会又冒出一个框；清空就是删掉', async () => {
    await open()
    await start('text')
    await draw([{ x: 300, y: 300 }])
    await type('越热凉得越快 $T_0$')
    await draw([{ x: 100, y: 350 }])
    expect(find('[data-jot-edit]')).toBeNull()
    expect(find('.dt2-jot-text')!.textContent).toContain('越热凉得越快')
    expect(find('.dt2-jot-text math')).not.toBeNull()
    await rest()
    expect(kept).toMatchObject([{ kind: 'text', text: '越热凉得越快 $T_0$' }])
    find('.dt2-jot-text')!.setAttribute('data-hit', '300 290 100 20')
    await draw([{ x: 310, y: 300 }])
    expect((find('[data-jot-edit]') as HTMLTextAreaElement).value).toBe('越热凉得越快 $T_0$')
    await type('  ')
    await draw([{ x: 100, y: 350 }])
    await rest()
    expect([kept, count('.dt2-jot-text')]).toEqual([[], 0])
  })

  it('没点别处就把工具收起来，正打着的字也留下', async () => {
    await open()
    await start('text')
    await draw([{ x: 300, y: 300 }])
    await type('还没写完')
    await press('[data-dt2-jot="close"]')
    await rest()
    expect(kept).toMatchObject([{ kind: 'text', text: '还没写完' }])
    expect([find('[data-dt2-jotbar]'), find('.dt2-jot-text')!.textContent]).toEqual([null, '还没写完'])
  })

  it('拿着笔的时候，答题的按钮照常能点', async () => {
    await open()
    for (let i = 0; i < 20 && !find('[data-dt2-wb-ask="open"]'); i += 1) await press('[data-dt2-wb-act="skip"]')
    await start('pen')
    const answer = '[data-dt2-wb-ask="open"] button'
    expect(pointer('pointerdown', { x: 30, y: 300 }, answer)).toBe(true)
    await press(answer)
    expect(replied).toEqual(['热的'])
    expect(count('.dt2-jots .dt2-jot-stroke')).toBe(0)
  })

  const keepNotes = '[data-dt2-wb-act="keep-notes"]'
  function watchNotes() {
    const snapshots: number[] = []
    vi.stubGlobal('fetch', async () => { snapshots.push(kept.length); return new Response('<!DOCTYPE html>') })
    vi.stubGlobal('URL', { createObjectURL: () => 'blob:x', revokeObjectURL: () => {} })
    const download = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
    return { snapshots, download }
  }

  it('存下我的笔记要等自动保存和这期间补的第二笔都存好', async () => {
    let finish!: () => void
    await open({ load: async () => kept, save: async (change) => {
      saves += 1
      await new Promise<void>((resolve) => { finish = resolve })
      kept = withJots(kept, change)
    } }, 'done')
    await start('pen')
    await draw(across({ x: 20, y: 200 }, { x: 90, y: 230 }))
    await rest()
    expect(saves).toBe(1)
    await draw(across({ x: 20, y: 240 }, { x: 90, y: 210 }))
    const { snapshots, download } = watchNotes()
    await press(keepNotes)
    await act(async () => { window.dispatchEvent(new Event('pagehide')) })
    expect([saves, kept.length, snapshots]).toEqual([1, 0, []])
    await act(async () => { finish() })
    expect([saves, kept.length, snapshots]).toEqual([2, 1, []])
    await press(keepNotes)
    await act(async () => { finish() })
    expect(snapshots).toEqual([2])
    expect(download).toHaveBeenCalledTimes(1)
  })

  it.each(['自动保存', '点击按钮'])('%s 时没存上，导出提示失败，重试存好后能再导出', async (when) => {
    let fail!: (error: Error) => void
    await open({ load: async () => kept, save: async (change) => {
      if (++saves === 1) await new Promise<void>((_, reject) => { fail = reject })
      kept = withJots(kept, change)
    } }, 'done')
    await start('pen')
    await draw(across({ x: 20, y: 200 }, { x: 90, y: 230 }))
    if (when === '自动保存') await rest()
    expect(saves).toBe(when === '自动保存' ? 1 : 0)
    const { snapshots, download } = watchNotes()
    await press(keepNotes)
    await act(async () => { fail(new Error('断了')) })
    expect(snapshots).toEqual([])
    expect(find('[data-dt2-share="failed"] [role="alert"]')).not.toBeNull()
    await rest(5200)
    expect([saves, kept.length, snapshots]).toEqual([2, 1, []])
    await press(keepNotes)
    expect(snapshots).toEqual([1])
    expect(download).toHaveBeenCalledTimes(1)
  })

  it('旧内容被拒收时，保留同一条笔记后来改好的内容', async () => {
    let refuse!: () => void
    await open({ load: async () => kept, save: async (change) => {
      if (++saves === 1) await new Promise<void>((_, reject) => { refuse = () => reject(new ApiError('x', 'invalid-input', [])) })
      kept = withJots(kept, change)
    } }, 'done')
    await start('text')
    await draw([{ x: 300, y: 300 }])
    await type('初稿')
    await draw([{ x: 100, y: 350 }])
    await rest()
    find('.dt2-jot-text')!.setAttribute('data-hit', '300 290 100 20')
    await draw([{ x: 310, y: 300 }])
    await type('修订稿')
    await draw([{ x: 100, y: 350 }])
    const { snapshots } = watchNotes()
    await press(keepNotes)
    await act(async () => { refuse() })
    await rest()
    expect(kept).toMatchObject([{ text: '修订稿' }])
    expect(snapshots).toEqual([1])
  })

  it('拒收的笔记仍在板上时不能导出旧文件，撤销后可以导出其余内容', async () => {
    await open({ load: async () => kept, save: async (change) => {
      if (change.put.some(({ color }) => color === 'red')) throw new ApiError('x', 'invalid-input', [])
      kept = withJots(kept, change)
    } }, 'done')
    await start('pen')
    await press('[data-dt2-jot-color="blue"]')
    await draw(across({ x: 20, y: 200 }, { x: 90, y: 200 }))
    await press('[data-dt2-jot-color="red"]')
    await draw(across({ x: 20, y: 240 }, { x: 90, y: 240 }))
    await press('[data-dt2-jot-color="blue"]')
    const { snapshots } = watchNotes()
    await press(keepNotes)
    await rest()
    expect(kept).toHaveLength(1)
    await press(keepNotes)
    expect(snapshots).toEqual([])
    expect(find('[data-dt2-share="failed"] [role="alert"]')).not.toBeNull()
    await press('[data-dt2-jot="undo"]')
    await press(keepNotes)
    expect(snapshots).toEqual([1])
    expect(find('[data-dt2-jotbar] [role="status"]')).toBeNull()
  })

  it('等保存时撤销到一笔不剩，不下载空文件', async () => {
    let finish!: () => void
    await open({ load: async () => kept, save: async (change) => {
      if (++saves === 1) await new Promise<void>((resolve) => { finish = resolve })
      kept = withJots(kept, change)
    } }, 'done')
    await start('pen')
    await draw(across({ x: 20, y: 200 }, { x: 90, y: 200 }))
    const { snapshots } = watchNotes()
    await press(keepNotes)
    await press('[data-dt2-jot="undo"]')
    await act(async () => { finish() })
    expect([saves, kept, snapshots]).toEqual([2, [], []])
  })

  it('没存上会说一声，隔一会儿自己再存；下次打开还在', async () => {
    let broken = true
    await open({ load: async () => kept, save: async (change) => { if (broken) throw new Error('断了'); kept = withJots(kept, change) } })
    await start('pen')
    await draw(across({ x: 20, y: 200 }, { x: 90, y: 230 }))
    await rest()
    expect(find('[data-dt2-jotbar] [role="status"]')!.textContent).toBe(jotZh.jotUnsaved)
    broken = false
    await rest(5200)
    expect([kept.length, find('[data-dt2-jotbar] [role="status"]')]).toEqual([1, null])
    act(() => root!.unmount())
    document.body.innerHTML = ''
    await open()
    expect(count('.dt2-jots')).toBe(1)
  })

  it('有一条宿主不收，别的照样存上', async () => {
    const asked: number[] = []
    await open({ load: async () => [], save: async ({ put }) => { asked.push(put.length); if (put.some(({ color }) => color === 'red')) throw new ApiError('x', 'invalid-input', []); kept = withJots(kept, { put, drop: [] }) } })
    await start('pen')
    await draw(across({ x: 20, y: 200 }, { x: 90, y: 200 }))
    await press('[data-dt2-jot-color="red"]')
    await draw(across({ x: 20, y: 240 }, { x: 90, y: 240 }))
    await press('[data-dt2-jot-color="blue"]')
    await draw(across({ x: 20, y: 280 }, { x: 90, y: 280 }))
    await rest(1500)
    expect(kept.map(({ color }) => color)).toEqual(['blue', 'blue'])
    expect(asked).toEqual([3, 1, 1, 1])
  })

  it('写在边上、这会儿露不出来的，边上留个小标，点一下挪过去', async () => {
    kept = [JotSchema.parse({ kind: 'text', id: 'a', at: 's1:0', side: 'right', color: 'red', unit: 16, x: 10, y: 10, text: '边上写的' })]
    await open()
    const moved = vi.fn()
    Element.prototype.scrollBy = moved
    expect(find('[data-dt2-jot-edge]')).toBeNull()
    find('.dt2-jot-text')!.setAttribute('data-box', '700 100 120 24')
    await act(async () => { find('.dt2-wb-board')!.dispatchEvent(new Event('scroll')); await vi.advanceTimersByTimeAsync(50) })
    expect(find('[data-dt2-jot-edge="right"]')!.dataset.color).toBe('red')
    await press('[data-dt2-jot-edge="right"]')
    expect(moved).toHaveBeenCalledWith({ left: 700 + 120 - 600 + 40, behavior: 'auto' })
    find('.dt2-jot-text')!.setAttribute('data-box', '400 100 120 24')
    await act(async () => { find('.dt2-wb-board')!.dispatchEvent(new Event('scroll')); await vi.advanceTimersByTimeAsync(50) })
    expect(find('[data-dt2-jot-edge]')).toBeNull()
  })

  it('以前那一遍只能看：笔记在，没有工具；圈一下和笔记不同时开', async () => {
    kept = [JotSchema.parse({ kind: 'text', id: 'a', at: 's1:0', color: 'blue', unit: 16, x: 10, y: 10, text: '上回写的' })]
    await open({ load: async () => kept }, 'past')
    expect(find('[data-dt2-wb-act="jot"]')).toBeNull()
    expect(find('.dt2-jot-text')!.textContent).toBe('上回写的')
    act(() => root!.unmount())
    document.body.innerHTML = ''
    await open()
    await start('pen')
    await press('[data-dt2-wb-act="circle"]')
    expect(find('[data-dt2-jotbar]')).toBeNull()
  })
})
