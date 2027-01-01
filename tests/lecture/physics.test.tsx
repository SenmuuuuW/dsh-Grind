import { renderToStaticMarkup } from 'react-dom/server'
import { describe, it, expect } from 'vitest'
import { handleHint, observation } from '../../src/client/lecture/physics/observe.js'
import { LabScene } from '../../src/client/lecture/physics/lab.js'
import { focusOf, foldBoard, isCopy } from '../../src/client/lecture/fold.js'
import { orderBeats } from '../../src/client/lecture/order.js'
import { deskOf } from '../../src/client/lecture/desk.js'
import { LECTURE_PROTOCOL } from '../../src/host/lecture/protocol.js'
import { experimentsFor, measurements, modelLine } from '../../src/host/lecture/physics.js'
import { toSpec } from '../../src/host/lecture/tool-spec.js'
import { checkSteps, elementsOf } from '../../src/model/lecture/check.js'
import { salvage } from '../../src/model/lecture/salvage.js'
import { stateSummary } from '../../src/model/lecture/guide.js'
import { balance, emission, orbit, push } from '../../src/model/lecture/physics/extra.js'
import { checkModel, MODELS, reading, settings, stopTime } from '../../src/model/lecture/physics/registry.js'
import { modelFor, omittedModel } from '../../src/model/lecture/physics/choose.js'
import { ActionSchema, StepSchema } from '../../src/model/lecture/schema.js'
import type { Lecture, PhysicsAction, Segment, Step } from '../../src/model/lecture/types.js'

const steps: Step[] = `
  {"say":"把密度 600 千克每立方米、体积 1 升的木块按进水里。刚松手时它全部浸没，浮力是 9.8 牛。","do":{"type":"physics","id":"tank","model":"buoyancy","at":0,"focus":"lift"}}
  {"say":"松手后看蓝箭头。木块一露出水面，排开的水变少，浮力就跟着减小。","do":{"type":"tune","target":"tank","at":0.25,"focus":"displaced"}}
  {"say":"浮稳后排水体积是 0.6 升，浮力和重力都是 5.88 牛。","do":{"type":"tune","target":"tank","at":"end","focus":"balance"}}
  {"say":"体积不变，换成密度 1400 千克每立方米的物块。它会沉到底，看看向上的力还多了哪一个。","do":{"type":"tune","target":"tank","focus":"support","params":[{"key":"density","value":1400}]}}`.split('\n').filter((s) => s.trim().startsWith('{"say"')).map((s) => StepSchema.parse(JSON.parse(s)))
const at = '2026-12-25T00:00:00.000Z'
const tank: PhysicsAction = { type: 'physics', model: 'buoyancy', id: 'tank' }
const part: Segment = { v: 1, id: 's1', sessionId: 'x', seq: 1, kind: 'lesson', title: '水中的木块', createdAt: at, steps }
const lecture: Lecture = { v: 1, sessionId: 'x', locale: 'zh', topic: '浮力', createdAt: at }
const initial = { kind: 'lesson' as const, onBoard: new Map(), checkTex: () => null, steps }

describe('实验从导师指令到白板', () => {
  it('给导师的示范可以原样播放。改密度时复用同一张图，回退就恢复；课后能对着它复述', () => {
    expect(steps).toHaveLength(4)
    expect(checkSteps(initial)).toEqual([])
    const beats = orderBeats([part], new Map(), new Set())
    const groups = foldBoard(beats)
    expect(groups[0]?.items).toHaveLength(1)
    expect(focusOf(groups, beats, 3)).toBe('s1:0')
    expect(deskOf(groups)?.pictures[0]?.kind).toBe('physics')
    expect(elementsOf([part]).get('tank')).toMatchObject({ params: [{ key: 'density', value: 1400 }] })
    const back = foldBoard(beats.slice(0, 2))[0]?.items[0]
    expect(back?.kind === 'physics' && back.moves.map(({ action }) => action.at)).toEqual([0.25])
  })
  it('插话不偷看随后改过的密度，换物体后按实际条件报数', () => {
    const report = (step: number) => stateSummary({ lecture: { ...lecture, cursor: { segmentId: 's1', step } }, segments: [part] })
    expect(report(0)).toContain('density=600')
    expect(report(0)).toContain('Buoyancy=9.8N')
    expect(report(2)).toContain('Buoyancy=5.88N')
    expect(report(3)).toContain('Weight=13.72N')
    const answer: Segment = { ...part, kind: 'answer', id: 's2', seq: 2, anchor: 's1:0', steps: [{ say: '再看一下。' }] }
    const during = stateSummary({ lecture: { ...lecture, cursor: { segmentId: 's2', step: 0 } }, segments: [part, answer] })
    expect(during).toContain('density=600')
    expect(during).not.toContain('density=1400')
  })
  it('物理课和插话优先给出对应模型，词义相近的其他课不提醒', () => {
    const boxes: Step[] = [{ say: '浮力作用。', do: { type: 'diagram', id: 'd', nodes: [], edges: [] } }]
    expect(omittedModel('浮沉', boxes, '')).toBe('buoyancy')
    expect(omittedModel('压强', steps, '浮力')).toBeUndefined()
    expect(modelFor('带电粒子在磁场中的匀速圆周运动')).toBe('magnetic')
    expect(modelFor('完全非弹性碰撞')).toBe('collision')
    expect(modelFor('福利和需求弹性，工作压力，运动鞋')).toBeUndefined()
    expect(modelFor('heat transfer')).toBe('heat')
    expect(stateSummary({ lecture, segments: [] })).toContain('physics model "buoyancy"')
  })
  it('拒绝错误条件、越界时间、不存在的模型、不对应的滑块', () => {
    const set = (key: string, value: number) => ({ key, value })
    expect(ActionSchema.safeParse({ ...tank, model: 'constructor' }).success).toBe(false)
    expect(ActionSchema.safeParse({ ...tank, code: 'anything' }).success).toBe(false)
    for (const params of [[set('speed', 2)], [set('volume', 0)], [set('density', 0)], [set('density', NaN)], [set('fluid', 13601)], [set('volume', 1), set('volume', 1.5)]]) expect(checkModel({ ...tank, params })).not.toEqual([])
    expect(checkModel({ ...tank, at: 6 })).not.toEqual([])
    expect(checkModel({ ...tank, model: 'lens', at: 1 })).not.toEqual([])
    const input = { ...initial, onBoard: new Map(), steps: [steps[1]!] }
    expect(checkSteps(input)).not.toEqual([])
    expect(salvage(input).dropped).toEqual([1])
  })
  it('后面一段接着动前面的实验：在那一段里另放一份，前面那份停在讲完时的样子', () => {
    const later: Segment = { ...part, id: 's2', seq: 2, title: '再重一点', steps: [{ say: '还是那只水箱，换成更重的。', do: { type: 'tune', target: 'tank', params: [{ key: 'density', value: 2000 }] } }] }
    expect(checkSteps({ ...initial, onBoard: elementsOf([part]), steps: later.steps })).toEqual([])
    const beats = orderBeats([part, later], new Map(), new Set())
    const [first, second] = foldBoard(beats).map(({ items }) => items[0]!)
    if (first?.kind !== 'physics' || second?.kind !== 'physics') throw new Error('没有接过来')
    expect([first.moves.length, second.moves.length, isCopy(first), isCopy(second)]).toEqual([3, 4, false, true])
    expect(focusOf(foldBoard(beats), beats, 4)).toBe(second.at)
    // 导师拿到的读数也接着前面的条件算
    expect(measurements(later.steps, elementsOf([part]))).toEqual([expect.stringContaining('density=2000')])
  })
  it('指定关键时刻会按题设重算，找不到这一步就给出有效选项', () => {
    const spec = MODELS.projectile!
    const metal = { ...tank, params: [{ key: 'density', value: 7800 }] }
    expect(checkModel(metal)).toEqual([])
    const drop = { ...tank, model: 'projectile', params: [{ key: 'height', value: 4.9 }, { key: 'speed', value: 0 }] }
    expect(checkModel(drop)).toEqual([])
    expect(stopTime(drop, settings(spec, drop), spec)).toBeCloseTo(1)
    const ball: PhysicsAction = { type: 'physics', id: 'ball', model: 'projectile', at: 'apex', params: [{ key: 'speed', value: 20 }, { key: 'angle', value: 30 }, { key: 'gravity', value: 10 }] }
    expect(ActionSchema.parse(ball)).toEqual(ball)
    const p = settings(spec, ball)
    expect(stopTime(ball, p, spec)).toBeCloseTo(1)
    expect(checkModel({ ...ball, at: 'turn' })[0]).toContain('apex')
    expect(checkModel({ ...ball, params: [{ key: 'speed', value: 0 }] })[0]).toContain('landing')
    expect(stopTime({ ...ball, at: 'melting', model: 'phase' }, { mass: 200, power: 1000 }, MODELS.phase!)).toBeCloseTo(41.8)
    expect(stopTime({ ...ball, at: 'melting', model: 'phase' }, { mass: 200, power: 500 }, MODELS.phase!)).toBeCloseTo(83.6)
  })
  it('只给导师本题用得上的实验，插话优先，不泄露题干', () => {
    const hint = (topic: string, question?: string) => experimentsFor({ lecture: { ...lecture, topic, question }, segments: [] })
    for (const topic of ['工作压力', '需求弹性', '树', '背单词 buoyancy', '古代航海史']) expect(hint(topic)).toBe('')
    const text = hint('浮力', '私有题干：热平衡呢？')
    expect(text).not.toContain('私有题干')
    expect(text).toContain('buoyancy (')
    expect(text.indexOf('heat (')).toBeLessThan(text.indexOf('buoyancy ('))
    expect(text).not.toContain('gas (')
    expect(JSON.stringify(toSpec(ActionSchema))).not.toContain('"buoyancy"')
    expect(ActionSchema.safeParse({ ...tank, model: 'constructor' }).success).toBe(false)
  })

  it.each(Object.keys(MODELS))('%s 在工具里可见，两种语言、最小值、最大值和默认值都能画并算出读数', (name) => {
    const spec = MODELS[name]!
    const tool = JSON.stringify(toSpec(ActionSchema))
    expect(tool).not.toContain('["buoyancy","pressure"')
    expect(LECTURE_PROTOCOL).not.toContain(name + ' (')
    expect(modelLine(name)).toContain(name + ' (')
    const action = { ...tank, model: name }
    expect(ActionSchema.parse(action)).toEqual(action)
    const initialValues = settings(spec, action)
    for (const pick of ['min', 'max', 'initial'] as const) {
      const params = spec.controls.map((c) => ({ key: c.key, value: c[pick] }))
      expect(checkModel({ ...action, params })).toEqual([])
      const p = settings(spec, { ...action, params })
      if (pick === 'initial') expect(p).toEqual(initialValues)
      const end = spec.duration(p)
      expect(Number.isFinite(end) && end > 0).toBe(true)
      for (const t of [0, end * 0.375, end]) for (const zh of [true, false]) {
        const out = spec.sample(p, t, zh)
        for (const compact of [true, false]) {
          const svg = renderToStaticMarkup(<svg><LabScene name={name} p={p} t={t} zh={zh} uid="s" compact={compact} /></svg>)
          expect(svg.length).toBeGreaterThan(150)
          expect(svg + out.note + out.metrics.map(reading).join(' ')).not.toMatch(/NaN|Infinity|undefined/)
        }
        const hints = [handleHint(name, p, zh), ...[true, false].map((run) => observation(name, p, t, out.metrics, run, zh))]
        for (const hint of hints) {
          expect(hint.length).toBeGreaterThan(5)
          expect(hint).not.toMatch(/NaN|Infinity|undefined/)
          expect(/[\u4e00-\u9fff]/.test(hint)).toBe(zh)
        }
      }
    }
  })
})

it('移动砝码或试探电荷时，即使方向没反转，观察提示也会跟着位置更新', () => {
  for (const zh of [true, false]) {
    const field = (radius: number) => {
      const p = { radius, source: 3, probe: 1 }
      const { metrics } = MODELS.field!.sample(p, 1, zh)
      return observation('field', p, 1, metrics, false, zh)
    }
    expect(field(0.65)).toContain('0.65 m')
    expect(field(0.85)).toContain('0.85 m')
    const trial = (arm: number) => observation('lever', { arm, left: 4, right: 2 }, 0, [], false, zh)
    expect(trial(1.5)).toContain('4 × 1.5 > 2 × 2')
    expect(trial(2.2)).toContain('4 × 2.2 > 2 × 2')
  }
})

it('两支温度计读到 50.17 和 49.83 时，板上的温差也是两数相减的结果', () => {
  const p = { hot: 80, cold: 20, mass: 200 }
  const t = MODELS.heat!.duration(p) * 0.4
  const svg = renderToStaticMarkup(<svg><LabScene name="heat" p={p} t={t} zh uid="h" compact /></svg>)
  expect(svg).toContain('50.17 °C')
  expect(svg).toContain('49.83 °C')
  expect(svg).toContain('ΔT ≈ 0.34 °C')
})

describe('力、轨道与光电阈值', () => {
  it('静摩擦力不超过推力；滑动时遵守 F=ma', () => {
    const p = { mass: 2, force: 6, friction: 0.5 }
    expect(push(p, 2)).toMatchObject({ a: 0, v: 0, x: 0, friction: 6 })
    const moving = push({ ...p, force: 15 }, 2)
    expect(moving.v).toBeCloseTo(5.2)
    expect(moving.x).toBeCloseTo(5.2)
  })
  it('等力矩保持水平，移远左端后左倾', () => {
    expect(balance({ left: 4, arm: 1, right: 2 }, 1).angle).toBe(0)
    expect(balance({ left: 4, arm: 1.5, right: 2 }, 0.3).angle).toBeLessThan(0)
  })
  it('地表上空 400 km 的圆轨道约 92 分钟，满足向心力条件', () => {
    const { period, a, radius, speed } = orbit({ height: 400 })
    expect(period / 60).toBeCloseTo(92.4, 0)
    expect(a).toBeCloseTo(speed ** 2 / radius * 1000)
  })
  it('提高光子通量不能越过逸出阈值，显示精度足以分辨 3.0996 与 3.1', () => {
    const p = { wavelength: 400, work: 3.1, flux: 4 }
    expect(emission(p).energy).toBeLessThan(0)
    expect(Number(reading(MODELS.photoelectric!.sample(p, 0, true).metrics[0]!))).toBeLessThan(3.1)
    expect(emission({ ...p, wavelength: 395 }).energy).toBeGreaterThan(0)
  })
})
