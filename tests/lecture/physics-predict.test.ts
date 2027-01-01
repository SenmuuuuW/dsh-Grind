import { describe, expect, it } from 'vitest'
import { sample } from '../../tools/lessons/physics/samples.js'
import { checkTex } from '../../src/host/lecture/tools.js'
import { checkSteps } from '../../src/model/lecture/check.js'
import { salvage } from '../../src/model/lecture/salvage.js'
import { guessFits, inviteOf, nailed, verdictText } from '../../src/model/lecture/guess.js'
import { StepSchema } from '../../src/model/lecture/schema.js'
import { buoyancyAt, buoyancyDuration } from '../../src/model/lecture/physics/fluids.js'
import { projectileAt, springAt } from '../../src/model/lecture/physics/mechanics.js'
import { checkPrediction, landingScale } from '../../src/model/lecture/physics/prediction.js'
import { checkModel, modelOf, settings, stopTime, tuned } from '../../src/model/lecture/physics/registry.js'
import type { PhysicsAction } from '../../src/model/lecture/types.js'

const tank = sample('buoyancy').steps[1]!.do as PhysicsAction
const ball = sample('projectile').steps[1]!.do as PhysicsAction
const spring = sample('spring').steps[1]!.do as PhysicsAction
const at = (a: PhysicsAction) => {
  const spec = modelOf(a.model)!, p = settings(spec, a)
  return { p, t: stopTime(a, p, spec) }
}

it('同一根弹簧，猜最快和猜掉头用不同的时刻，二者相差四分之一周期', () => {
  const fastest = sample('spring', false, true).steps[1]!.do as PhysicsAction
  expect(checkPrediction(fastest)).toBe(null)
  expect(at(fastest).t).toBeCloseTo(at(spring).t / 2)
  expect(verdictText(fastest, [0], 'zh')).toMatch(/最快.*6 m.s.*重合/)
  expect(verdictText(fastest, [.6], 'zh')).toMatch(/左边 0.6 m.*动能/)
})

it('可以从液面上、液面下和网架松手。全浸之前浮力随深度变，最后各力平衡', () => {
  for (const centre of [5, 0, -4.99999, -5, -10, -18]) for (const density of [100, 600, 999.99, 1000, 1000.0000000000001, 1400, 22500]) {
    const p = { centre, gravity: 10, density }, end = buoyancyDuration(p)
    const start = buoyancyAt(p, 0)
    expect(start.depth).toBeCloseTo(-centre / 100)
    expect(start.lift).toBeCloseTo(Math.min(10, 5 - centre))
    expect(Number.isFinite(end)).toBe(true)
    const state = buoyancyAt(p, end)
    expect(state.settled).toBe(true)
    expect(state.weight).toBeCloseTo(state.lift + state.support)
    expect(state.speed).toBe(0)
  }
})

describe('三次先猜再讲使用真实的讲稿检查和同一组数', () => {
  for (const part of [sample('buoyancy'), sample('buoyancy', true), sample('projectile'), sample('spring')]) {
    it(part.title + part.steps[0]!.say + part.steps[1]!.say, () => {
      for (const step of part.steps) expect(StepSchema.safeParse(step).success).toBe(true)
      expect(checkSteps({ kind: 'lesson', steps: part.steps, checkTex, onBoard: new Map() })).toEqual([])
      expect(part.steps.filter(s => inviteOf(s.do))).toHaveLength(1)
    })
  }
  it('用物理坐标记一次，直接听不留评语，准确标中只复述观察', () => {
    for (const [a, real] of [[tank, -1], [ball, 40], [spring, -0.6]] as const) {
      expect(checkPrediction(a)).toBeNull()
      expect(guessFits(a, [real])).toBe(true)
      for (const values of [[NaN], [], [Infinity], [real, real], [1e6], [-1e6]]) expect(guessFits(a, values)).toBe(false)
      expect(guessFits({ ...a, guess: undefined }, [real])).toBe(false)
      expect(nailed(a, [real])).toBe(true)
      expect(verdictText(a, null, 'zh')).toBe('')
      expect(verdictText(a, [real], 'zh')).toContain('重合')
      expect(verdictText(a, [real], 'zh')).not.toMatch(/猜对|正确|掌握|厉害|真棒|因为/)
      expect(verdictText(a, [real], 'en')).toContain('right on your mark')
    }
  })
  it('检查预测的目标时刻；不适用的邀请可摘掉，模型和条件留下', () => {
    expect(checkPrediction({ ...spring, at: 'equilibrium' })).toContain('compressed')
    expect(checkPrediction({ ...ball, at: 1 })).toContain('landing')
    expect(checkPrediction({ ...tank, at: 0.25 })).toContain('end')
    expect(checkPrediction({ ...ball, params: [{ key: 'speed', value: 0 }, { key: 'height', value: 0 }] })).toContain('motion')
    const steps = [...sample('spring').steps.slice(0, 1), { say: '看物体的位置。', do: { ...tank, model: 'pendulum', params: [{ key: 'length', value: 1.3 }] } }]
    const input = { steps, kind: 'lesson' as const, checkTex, onBoard: new Map() }
    expect(checkSteps(input).some(i => i.message.includes('Omit guess'))).toBe(true)
    expect(salvage(input).steps.at(-1)?.do).toMatchObject({ ...steps[1]!.do, guess: undefined })
    expect(checkModel({ ...tank, focus: 'vx' })).not.toEqual([])
    expect(checkModel(tank, { type: 'tune', target: tank.id, focus: 'weight' })).toEqual([])
  })
})

describe('同一帧上对照虚线和真位置', () => {
  it('物块中心取水面为 0，向上为正。600 kg/m³ 的 1 L 方块排水 0.6 L，重力和浮力都是 6 N', () => {
    const { p, t } = at(tank)
    const state = buoyancyAt(p, t)
    expect(state.settled).toBe(true)
    expect(t).toBeLessThan(5)
    expect(checkModel({ ...tank, at: 5 })).toEqual([])
    expect(at({ ...tank, at: 5, guess: undefined }).t).toBe(5)
    expect(state.depth * 100).toBeCloseTo(1, 8)
    expect(state.displaced).toBeCloseTo(.6)
    expect(state.lift).toBeCloseTo(6)
    expect(state.weight).toBeCloseTo(6)
    expect(verdictText(tank, [-6.5], 'zh')).toMatch(/水面下方 1 cm.*高 5.5 cm.*排开.*浮力/)
    expect(verdictText(tank, [1], 'zh')).toMatch(/低 2 cm/)
    const alcohol = { ...tank, params: [{ key: 'fluid', value: 790 }] }
    expect(verdictText(alcohol, [0], 'zh')).toContain('液面')
    expect(verdictText(alcohol, [0], 'zh')).not.toContain('水面')
  })
  it('995 kg/m³ 时 5 秒还没露头，默认一定演到停稳；单独问 5 秒的只看到当时', () => {
    const slow = sample('buoyancy', true).steps[1]!.do as PhysicsAction
    const { p, t } = at(slow)
    expect(t).toBeGreaterThan(5)
    expect(buoyancyAt(p, 5)).toMatchObject({ settled: false, ratio: 1 })
    expect(buoyancyAt(p, t)).toMatchObject({ settled: true, speed: 0 })
    expect(buoyancyAt(p, t).depth).toBeCloseTo(.0495, 9)
    expect(at({ ...slow, at: 'five' }).t).toBe(5)
    const timed = { ...slow, at: 5, guess: '5 秒后，物块中心在哪儿？' }
    expect(checkPrediction(timed)).toBeNull()
    expect(checkPrediction({ ...slow, at: 5 })).toContain('omit at')
    expect(checkPrediction({ ...timed, at: undefined })).toContain('at:5')
    expect(verdictText(timed, [0], 'zh')).toMatch(/5 秒后.*还在/)
    expect(verdictText(slow, [0], 'zh')).toMatch(/停稳后.*4.95 cm/)
  })
  it('贴近悬浮、落底或极轻都按状态收尾，不把时间上限当终态', () => {
    for (const gravity of [1.6, 9.8, 10, 25]) for (const fluid of [500, 790, 1030, 13600]) {
      for (const density of [100, fluid - 1e-5, fluid, fluid + 1e-5, 22500]) {
        const p = { density, fluid, gravity, volume: 0.05 }
        const t = buoyancyDuration(p)
        expect(Number.isFinite(t)).toBe(true)
        const state = buoyancyAt(p, t)
        expect(state.settled).toBe(true)
        expect(state.lift + state.support).toBeCloseTo(state.weight, 7)
        expect(state.depth).toBeCloseTo(density === fluid ? .1 : density > fluid ? .18 : .1 * (density / fluid - .5), 7)
        expect(buoyancyAt(p, t + 1).depth).toBe(state.depth)
      }
    }
  })
  it('同样高度和初速换角度不换尺；任意落点都能猜得更远，20 m/s 平抛 2 s 落在 40 m', () => {
    const { p, t } = at(ball), ruler = landingScale(p)
    expect(t).toBeCloseTo(2)
    expect(projectileAt(p, t).x).toBeCloseTo(40)
    expect(20 / ruler.step).toBeCloseTo(Math.round(20 / ruler.step))
    for (const angle of [0, 25, 35.26, 45, 79, 90]) {
      const q = { ...p, angle }
      expect(landingScale(q)).toEqual(ruler)
      expect(projectileAt(q, 0).range).toBeLessThan(ruler.max)
    }
    expect(verdictText(ball, [30], 'zh')).toMatch(/40 m.*靠右 10 m.*20 m.*2 s/)
  })
  it('弹簧先猜第一次掉头；只换观察的量不会跳到下一个周期', () => {
    const { p, t } = at(spring)
    expect(t).toBeCloseTo(Math.PI / 10)
    expect(springAt(p, t).x).toBeCloseTo(-.6)
    expect(springAt(p, t).v).toBeCloseTo(0)
    expect(springAt(p, t / 2).v).toBeCloseTo(-6)
    expect(verdictText(spring, [0], 'zh')).toMatch(/平衡位置.*往左走了 0.6 m.*弹力.*速度/)
    const next = tuned(spring, { type: 'tune', target: spring.id, focus: 'v' })
    expect(inviteOf(next)).toBeUndefined()
    expect(at(next).t).toBe(t)
  })
})
