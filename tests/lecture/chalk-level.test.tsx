// @vitest-environment jsdom
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'

import type { Item } from '../../src/client/lecture/fold.js'
import type { LecturePlayer } from '../../src/client/lecture/player.js'
import { PlotCard } from '../../src/client/lecture/views/plot.js'
import { setLocale } from '../../src/client/text.js'
import type { PlotAction } from '../../src/model/lecture/types.js'

const fill: PlotAction = { type: 'plot', id: 'tank', xMin: 0, xMax: 24, fn: '40-32*exp(-x/8)', label: '水箱水位', xLabel: '时间（秒）', yLabel: '水位（厘米）' }
const back: PlotAction = { ...fill, fn: '8+20*exp(-(x-8)/8)', xMin: 8, label: '第 8 秒拧回进水之后' }
type Card = Extract<Item, { kind: 'plot' }>
const item: Card = { at: 'word-1', kind: 'plot', action: back, beat: 0, planned: [], areas: [],
  curves: [{ action: { type: 'curve', target: 'tank', fn: '40-12*exp(-(x-8)/8)', label: '若不拧回去' }, beat: 1 }],
  points: [{ action: { type: 'point', target: 'tank', x: 16, y: 15.36, label: '15.4 厘米' }, beat: 2 }],
}
const attr = (name: string) => Number(document.querySelector(`[data-${name}]`)!.getAttribute(`data-${name}`))
const press = (key: string) => act(() => { document.querySelector('rect[role="slider"]')!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })) })
let root: Root
function render(card: Partial<Card> = {}, waiting = false, progress: number[] = []) {
  const player = { onFrame: () => () => undefined, elapsedOf: (beat: number) => progress[beat] ?? Infinity, durationOf: () => 1 } as unknown as LecturePlayer
  const turn = { waiting, live: waiting, now: false, guess: undefined, decide: () => undefined }
  act(() => root.render(<PlotCard item={{ ...item, ...card }} player={player} width={318} turn={turn} />))
}
beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  setLocale('zh')
  root = createRoot(document.body.appendChild(document.createElement('div')))
})
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = '' })

describe('水位和时间用曲线自己的坐标', () => {
  it('等待学生时不输出水面、后续点、参考线、读数或可访问性答案', () => {
    render({ action: { ...back, guess: '你觉得水位怎么变？' } }, true)
    expect(document.querySelector('[data-water], [data-level-time], [data-dot], [data-reference-height], .dt2-wb-curve-more')).toBeNull()
    expect(document.querySelector('.dt2-wb-curve')!.getAttribute('d')).toBe('')
    expect(document.body.innerHTML).not.toMatch(/15\.36|15\.4|若不拧回去/)
  })
  it('第一笔走到哪里就读哪里，将来要补的线没有提前出现', () => {
    render({ action: fill, points: [], curves: [], planned: [item.curves[0]!.action] }, false, [1 / 3])
    expect(attr('level-time')).toBeCloseTo(8)
    expect(attr('level-height')).toBeCloseTo(40 - 32 / Math.E)
    expect(document.querySelector('[data-reference-height], [role="slider"]')).toBeNull()
  })
  it('读数按函数而非导师手写的近似值；两条线共用一只钟，回退水柱高度相符', () => {
    render()
    const h = 8 + 20 / Math.E
    expect(attr('level-height')).toBeCloseTo(h, 10)
    expect(document.querySelector('[data-spot="t8"]')!.textContent).toBe('8')
    expect(document.body.textContent).toContain('调节后水位降了，不调则升了')
    expect(attr('reference-height')).toBeCloseTo(40 - 12 / Math.E)
    expect(Number(document.querySelector('.dt2-wb-dot')!.getAttribute('cy'))).toBeCloseTo(Number(document.querySelector('[data-water]')!.getAttribute('y')))
    const height = () => Number(document.querySelector('[data-water]')!.getAttribute('height'))
    const before = height()
    press('Home')
    expect(attr('level-time')).toBe(8)
    expect(attr('level-height')).toBe(28)
    expect(attr('reference-height')).toBe(28)
    expect(height() / before).toBeCloseTo(28 / h)
    press('End')
    expect(attr('level-height')).toBeCloseTo(8 + 20 * Math.exp(-2))
    expect(document.querySelector('[data-dot]')!.getAttribute('data-at')).toMatch(/^24,/)
    act(() => document.querySelector('button')!.click())
    expect(attr('level-time')).toBe(16)
    expect(height()).toBeCloseTo(before)
  })
  it('没有预放点也可横移，手指坐标算进图的缩放和留白；另一条线仍取同一时刻', () => {
    render({ points: [] })
    const svg = document.querySelector('svg')!
    const area = svg.querySelector('rect[role="slider"]')!
    area.setPointerCapture = () => undefined
    svg.getBoundingClientRect = () => ({ left: 30, top: 0, width: 159, height: 146 }) as DOMRect
    const px = (fraction: number) => 30 + 0.5 * (Number(area.getAttribute('x')) + fraction * Number(area.getAttribute('width')))
    const fire = (type: string, fraction: number) => act(() => { area.dispatchEvent(new MouseEvent(type, { clientX: px(fraction), bubbles: true })) })
    fire('pointerdown', 0)
    expect(attr('level-time')).toBe(8)
    fire('pointermove', 0.5)
    expect(attr('level-time')).toBe(16)
    expect(attr('reference-height')).toBeCloseTo(40 - 12 / Math.E)
    fire('pointerup', 0.5)
  })
  it('只认明确的双轴、单位和水箱语义，其他普通图与独立标注保持原状', () => {
    for (const change of [{ label: '水' }, { yLabel: '水位' }, { xLabel: '时间' }, { yLabel: '水位变化率 (cm/s)' }, { yLabel: '水温（℃）' }, { label: '水箱水位偏差' }, { label: '水箱水位（米）' }, { fn: 'x-1' }]) {
      render({ action: { ...fill, ...change } })
      expect(document.querySelector('[data-water]')).toBeNull()
      expect(document.querySelector('[data-dot]')!.getAttribute('data-at')).toBe('16,15.36')
    }
    render({ action: { ...fill, label: 'Tank water level', xLabel: 'time / min', yLabel: 'water level (m)' } })
    expect(document.querySelector('[data-level-time]')).toBeTruthy()
    expect(document.querySelector('[data-dot]')!.getAttribute('data-at')).toBe('16,15.36')
  })
})
