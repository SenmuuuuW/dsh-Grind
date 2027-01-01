import { describe, expect, it } from 'vitest'

import { endsOf, grown, placesOf } from '../../src/model/lecture/scene.js'
import { checkGrow } from '../../src/model/lecture/scene-check.js'
import type { ScenePart } from '../../src/model/lecture/scene.js'
import { opened } from '../../src/model/lecture/solid.js'

const cube: ScenePart = { id: 's', is: 'solid', solid: 'cuboid', x: 50, y: 35 }
const letters = (parts: readonly ScenePart[]): string[] => parts.flatMap(({ is, text }) => (is === 'dot' ? [text ?? ''] : []))
const hidden = (parts: readonly ScenePart[]): string[] => parts.filter(({ is, look }) => is === 'line' && look === 'ghost').map(({ id }) => id).sort()

describe('立体图形', () => {
  it('正方体默认标好八个顶点，看不见的三条棱是虚线', () => {
    const parts = opened(cube)
    expect(letters(parts)).toEqual(['A', 'B', 'C', 'D', 'A₁', 'B₁', 'C₁', 'D₁'])
    expect(parts.filter(({ is }) => is === 'line')).toHaveLength(12)
    expect(hidden(parts)).toEqual(['s-AD', 's-CD', 's-DD1'])
  })
  it('棱锥、棱柱的字母和虚线', () => {
    const pyramid = opened({ ...cube, solid: 'pyramid' })
    expect(letters(pyramid)).toEqual(['A', 'B', 'C', 'D', 'P'])
    expect(hidden(pyramid)).toEqual(['s-AD', 's-CD', 's-DP'])
    const prism = opened({ ...cube, solid: 'prism' })
    expect(letters(prism)).toEqual(['A', 'B', 'C', 'A₁', 'B₁', 'C₁'])
    expect(hidden(prism)).toEqual(['s-AC'])
  })
  it('每一种都画得进画布，字母不压在自己的棱上', () => {
    for (const body of [cube, { ...cube, size: [3, 1, 1] }, { ...cube, size: [1, 1, 2] }, ...[3, 4, 5, 6].flatMap((sides) => [{ ...cube, solid: 'prism' as const, sides }, { ...cube, solid: 'pyramid' as const, sides }])]) {
      expect(checkGrow([], { add: [body] })).toEqual([])
      const parts = opened(body)
      const places = placesOf(parts)
      for (const { id } of parts.filter(({ is }) => is === 'dot')) {
        const [way, at] = [places.get(id)!.hands[0]!, places.get(id)!]
        for (const { from, to } of parts.filter((one) => one.from === id || one.to === id)) {
          const far = places.get((from === id ? to : from)!)!
          const gap = Math.abs(((Math.atan2(far.y - at.y, far.x - at.x) * 180) / Math.PI - way + 540) % 360 - 180)
          expect(gap, `${body.solid} ${body.sides ?? ''} ${id}`).toBeGreaterThan(20)
        }
      }
    }
  })
  it('正方体的四条体对角线、六个面的对角线，都不从别的顶点上穿过去', () => {
    const parts = opened(cube)
    const places = placesOf(parts)
    const at = (name: string) => places.get(`s-${name}`)!
    const all = ['A', 'B', 'C', 'D', 'A1', 'B1', 'C1', 'D1']
    for (const [a, b] of [['A', 'C1'], ['B', 'D1'], ['C', 'A1'], ['D', 'B1'], ['A', 'C'], ['B', 'D'], ['A', 'B1'], ['B', 'C1'], ['A1', 'C1'], ['A', 'D1']] as const) {
      const [p, q] = [at(a), at(b)]
      for (const name of all.filter((one) => one !== a && one !== b)) {
        const o = at(name)
        const t = Math.max(0, Math.min(1, ((o.x - p.x) * (q.x - p.x) + (o.y - p.y) * (q.y - p.y)) / ((q.x - p.x) ** 2 + (q.y - p.y) ** 2)))
        expect(Math.hypot(p.x + (q.x - p.x) * t - o.x, p.y + (q.y - p.y) * t - o.y), `${a}${b} 和 ${name}`).toBeGreaterThan(1.5)
      }
    }
  })
  it('题里用别的字母就照题里的，数不对就说清楚；说了不标就不标', () => {
    expect(letters(opened({ ...cube, names: ['E', 'F', 'G', 'H', 'E1', 'F1', 'G1', 'H1'] }))[4]).toBe('E₁')
    expect(checkGrow([], { add: [{ ...cube, names: ['A', 'B', 'C', 'D'] }] })[0]).toMatch(/8 vertices/)
    expect(letters(opened({ ...cube, letters: false }))).toEqual(Array(8).fill(''))
  })
  it('后面能连对角线、在棱上取中点、点亮一条棱；连线一直画到点上', () => {
    const before = grown([], { add: [cube] })
    const add: ScenePart[] = [{ id: 'd', is: 'line', from: 's-A', to: 's-C1' }, { id: 'E', is: 'dot', text: 'E', from: 's-A', to: 's-B' }]
    expect(checkGrow(before, { add, change: [{ id: 's-AB', look: 'bright', text: '4' }] })).toEqual([])
    const after = grown(before, { add, change: [{ id: 's-AB', look: 'bright' }] })
    const places = placesOf(after)
    const [a, b, e] = ['s-A', 's-B', 'E'].map((id) => places.get(id)!) as unknown as [{ x: number; y: number }, { x: number; y: number }, { x: number; y: number }]
    expect(e.x).toBeCloseTo((a.x + b.x) / 2)
    expect(endsOf(after.find(({ id }) => id === 'd')!, after, places)![0]).toMatchObject({ x: a.x, y: a.y })
    expect(checkGrow(before, { add: [{ id: 'd', is: 'line', from: 's-A', to: 's-Q' }] })[0]).toMatch(/s-Q/)
  })
  it('整个变淡、挪开、拿掉，棱和顶点跟着走，虚线还是虚线', () => {
    const before = grown([], { add: [cube] })
    const faint = grown(before, { change: [{ id: 's', look: 'faint', x: 60 }] })
    expect(faint.find(({ id }) => id === 's-AB')?.look).toBe('faint')
    expect(hidden(faint)).toHaveLength(3)
    expect(faint.find(({ id }) => id === 's-A')!.x! - before.find(({ id }) => id === 's-A')!.x!).toBeCloseTo(10)
    expect(grown(before, { change: [{ id: 's', look: 'gone' }] })).toEqual([])
  })
})
