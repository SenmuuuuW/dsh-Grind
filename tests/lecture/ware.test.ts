import { describe, expect, it } from 'vitest'

import { checkGrow } from '../../src/model/lecture/scene-check.js'
import { endsOf, grown, halves, placesOf, tagsOf } from '../../src/model/lecture/scene.js'
import { fitted } from '../../src/model/lecture/scene-view.js'
import type { ScenePart } from '../../src/model/lecture/scene.js'
import { unpictured } from '../../src/model/lecture/pictured.js'
import { arranged, namesWare, pipeRoute, wareBox } from '../../src/model/lecture/ware.js'

const still: ScenePart[] = [
  { id: 'f', is: 'ware', ware: 'distilling-flask', x: 24, y: 30, fill: 0.45, text: '蒸馏烧瓶' },
  { id: 't', is: 'ware', ware: 'thermometer', on: 'f-neck', text: '温度计' },
  { id: 'c', is: 'ware', ware: 'condenser', on: 'f-arm', text: '冷凝管' },
  { id: 'a', is: 'ware', ware: 'adapter', on: 'c-out' },
  { id: 'r', is: 'ware', ware: 'conical-flask', on: 'a-out', fill: 0.2 },
]

describe('实验仪器自己拼到一起', () => {
  it('一件接一件，口对着口', () => {
    expect(checkGrow([], { add: still })).toEqual([])
    const parts = grown([], { add: still })
    const at = placesOf(parts)
    expect(at.get('t-bulb')).toMatchObject({ x: expect.closeTo(at.get('f-neck')!.x), y: expect.closeTo(at.get('f-neck')!.y) })
    expect(at.get('c-top')).toMatchObject({ x: expect.closeTo(at.get('f-arm')!.x), y: expect.closeTo(at.get('f-arm')!.y) })
    // 冷凝管往下斜：进水口比出水口低，接液瓶在最右边
    expect(at.get('c-water-in')!.y).toBeGreaterThan(at.get('c-water-out')!.y)
    expect(at.get('r')!.x).toBeGreaterThan(at.get('c-out')!.x)
  })

  it('温度计能从支管口挪到液体里，名字跟着走', () => {
    const before = grown([], { add: still })
    expect(checkGrow(before, { change: [{ id: 't', on: 'f-liquid' }] })).toEqual([])
    const after = grown(before, { change: [{ id: 't', on: 'f-liquid' }, { id: 'f', text: '烧瓶' }] })
    const at = placesOf(after)
    expect(at.get('t-bulb')!.y).toBeCloseTo(at.get('f-liquid')!.y)
    expect(after.find(({ id }) => id === 'f-name')?.text).toBe('烧瓶')
    expect(tagsOf(after).get('t-name')).toBeDefined()
    expect(grown(after, { change: [{ id: 't', look: 'gone' }] }).some(({ id }) => id.startsWith('t'))).toBe(false)
  })

  it('接错地方说得清：该接在口上，挪到没有的口也退回', () => {
    expect(checkGrow([], { add: [still[0]!, { id: 't', is: 'ware', ware: 'thermometer', on: 'f' }] }).join()).toContain('f-mouth')
    expect(checkGrow([], { add: [still[0]!, { id: 't', is: 'ware', ware: 'thermometer', on: 'f-side' }] }).join()).toContain('f-side')
    expect(checkGrow(grown([], { add: still }), { change: [{ id: 't', on: 'f-side' }] }).join()).toContain('f-side')
    expect(checkGrow([], { add: [{ id: 'flask', is: 'shape', x: 25, y: 45, r: 12 }] }).join()).toContain('distilling-flask')
  })

  it('一根进、一根出的两根导管不叠在一起；倒扣的瓶子从下面绕进去', () => {
    const wash: ScenePart[] = [
      { id: 'a', is: 'ware', ware: 'flask', x: 16, y: 38 }, { id: 'b', is: 'ware', ware: 'bottle', x: 45, y: 50 }, { id: 'c', is: 'ware', ware: 'bottle', x: 75, y: 50 },
      { id: 'p', is: 'pipe', from: 'a-mouth', to: 'b-liquid' }, { id: 'q', is: 'pipe', from: 'b-mouth', to: 'c-liquid' },
    ]
    expect(checkGrow([], { add: wash })).toEqual([])
    const parts = grown([], { add: wash })
    const route = (id: string) => pipeRoute(parts.find((one) => one.id === id)!, parts, placesOf(parts))
    expect(route('q')[0]!.x - route('p').at(-1)!.x).toBeGreaterThan(2)
    const over = grown([], { add: [{ id: 'g', is: 'ware', ware: 'bottle', x: 70, y: 40, turn: 180 }, { id: 't', is: 'ware', ware: 'test-tube', x: 20, y: 20, turn: 80 }, { id: 'p', is: 'pipe', from: 't-mouth', to: 'g-mouth' }] })
    const places = placesOf(over)
    const box = wareBox(over[0]!, places.get('g')!)
    expect(Math.max(...pipeRoute(over.at(-1)!, over, places).map(({ y }) => y))).toBeGreaterThan(box.y + box.h)
  })

  it('线从杯口进去、从杯底捅出来，请他换成一根棒；用线凑出来的冷凝管也退回', () => {
    const cup: ScenePart = { id: 'cup', is: 'ware', ware: 'beaker', x: 45, y: 18, fill: 0.6 }
    expect(checkGrow([], { add: [cup, { id: 'nail', is: 'line', x: 45, y: 4, x2: 45, y2: 46, thick: true, text: '铁钉' }] }).join()).toContain('cup-liquid')
    expect(checkGrow([], { add: [cup, { id: 'nail', is: 'ware', ware: 'rod', on: 'cup-liquid', fill: 0.5, liquid: 'red', text: '铁钉' }] })).toEqual([])
    const lines = [30, 40, 50, 60].map((x, i): ScenePart => ({ id: `l${i}`, is: 'line', x, y: 5, x2: x, y2: 60 }))
    expect(namesWare('冷凝管剖开看', lines)).toBe(true)
    expect(namesWare('两条平行的河', lines)).toBe(false)
  })

  it('只说指向哪个口，箭头自己从外面指进来；东西少就凑近看', () => {
    const add: ScenePart[] = [{ id: 'c', is: 'ware', ware: 'condenser', x: 50, y: 35, turn: 90 }, { id: 'in', is: 'line', to: 'c-water-in', arrow: true, text: '冷水进' }, { id: 't', is: 'text', by: 'c-tube', text: '内管' }]
    expect(checkGrow([], { add })).toEqual([])
    const parts = grown([], { add })
    const at = placesOf(parts)
    const [from, to] = endsOf(parts.find(({ id }) => id === 'in')!, parts, at)!
    expect(to.x).toBeCloseTo(at.get('c-water-in')!.x)
    expect(Math.abs(from.x - to.x)).toBeCloseTo(9)
    const alone = grown([], { add: [{ id: 'cup', is: 'ware', ware: 'beaker', x: 20, y: 18 }] })
    const view = fitted(alone, placesOf(alone), new Map(), 5)
    expect(view.w).toBeLessThan(60)
    expect(view.x + view.w / 2).toBeCloseTo(20, 0)
  })

  it('电极和盐桥都写「插在液体里」，自动左右分开', () => {
    const cell = grown([], { add: [
      { id: 'l', is: 'ware', ware: 'beaker', x: 30, y: 45 }, { id: 'r', is: 'ware', ware: 'beaker', x: 70, y: 45 },
      { id: 'zn', is: 'ware', ware: 'rod', on: 'l-liquid' }, { id: 'cu', is: 'ware', ware: 'rod', on: 'r-liquid' }, { id: 's', is: 'pipe', from: 'l-liquid', to: 'r-liquid', thick: true },
    ] })
    const parts = arranged(cell, placesOf(cell))
    const by = (id: string) => parts.find((one) => one.id === id)
    expect([by('zn')?.on, by('cu')?.on, by('s')?.from, by('s')?.to]).toEqual(['l-left', 'r-right', 'l-right', 'r-left'])
    expect(arranged(parts, placesOf(parts))).toEqual(parts)
  })

  it('说到装置却只有字，提醒画出来', () => {
    const steps = [{ say: '温度计的水银球要放在支管口旁边，蒸气从这里进冷凝管。' }, { say: '把它插进烧瓶的液体里，温度计读的就是液体。', do: { type: 'write', id: 'n', text: '水银球在支管口' } }]
    expect(unpictured({ kind: 'lesson', steps: steps as never, onBoard: new Map() })).toContain('ware')
  })

  it('一万人分成几路只有表和数，也提醒画出来', () => {
    const steps = [{ say: '真有病的约 10 人，没病的约 9990 人。' }, { say: '9990 位健康人里约 100 人会被误报成阳性，这就是假阳性。', do: { type: 'write', id: 'n', text: '真阳性约 10 人，假阳性约 100 人' } }]
    expect(unpictured({ kind: 'lesson', steps: steps as never, onBoard: new Map() })).toContain('splits')
    expect(unpictured({ kind: 'lesson', steps: [...steps, { say: '看图。', do: { type: 'diagram', id: 'd', nodes: [], edges: [] } }] as never, onBoard: new Map() })).toBeUndefined()
  })

  it('骑车的人、汽车也有现成的：轮子着地的地方有名字，掉头是朝左，不是四脚朝天', () => {
    const add: ScenePart[] = [{ id: 'b', is: 'ware', ware: 'cyclist', x: 46, y: 46.5 }, { id: 'A', is: 'dot', on: 'b-front', text: 'A' }, { id: 'c', is: 'ware', ware: 'car', x: 80, y: 48.8, turn: 180, r: 8 }]
    expect(checkGrow([], { add })).toEqual([])
    const places = placesOf(grown([], { add }))
    expect(places.get('A')).toMatchObject({ x: 56, y: 56 })
    expect(places.get('c-nose')!.x).toBeLessThan(80)
    expect(places.get('c-rear')!.y).toBeGreaterThan(48.8)
  })
  it('拿小人、棍子凑骑车的，告诉导师有现成的', () => {
    expect(checkGrow([], { add: [{ id: 'rider', is: 'thing', thing: 'person', x: 49, y: 24, text: '骑手' }] })[0]).toContain('ready drawing')
    expect(checkGrow([], { add: [{ id: 'p', is: 'thing', thing: 'person', x: 49, y: 24, text: '买家' }] })).toEqual([])
  })

  it('地面线拉满整张图，也照样把骑车的人放大看', () => {
    const add: ScenePart[] = [{ id: 'road', is: 'line', x: 3, y: 55.5, x2: 97, y2: 55.5 }, { id: 'b', is: 'ware', ware: 'cyclist', x: 50, y: 46 }]
    const parts = grown([], { add })
    const view = fitted(parts, placesOf(parts), new Map(), 5)
    expect(view.w).toBeLessThan(65)
    expect(view.y + view.h).toBeGreaterThan(55.5)
    const both = grown(parts, { add: [{ id: 'c', is: 'ware', ware: 'car', x: 15, y: 48 }] })
    expect(fitted(both, placesOf(both), new Map(), 5).x).toBeLessThan(0)
  })

  it('椭圆：海水鼓起来能比着画，箭头停在圆边上而不是方框的角上', () => {
    const add: ScenePart[] = [{ id: 'sea', is: 'shape', x: 30, y: 35, r: 20, ry: 14 }, { id: 'earth', is: 'shape', x: 30, y: 35, r: 12 }, { id: 'moon', is: 'shape', x: 80, y: 10, r: 5 }, { id: 'pull', is: 'line', from: 'earth', to: 'moon', arrow: true }]
    expect(checkGrow([], { add })).toEqual([])
    const parts = grown(add, { change: [{ id: 'sea', r: 24, ry: 11 }] })
    expect(halves(parts[0]!)).toEqual([24, 11])
    expect(halves({ ...parts[0]!, turn: 90 })[0]).toBeCloseTo(11)
    const [start] = endsOf(parts[3]!, parts, placesOf(parts))!
    expect(Math.hypot(start.x - 30, start.y - 35)).toBeCloseTo(13.4)
  })
})
