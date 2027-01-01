// @vitest-environment jsdom
/** 活模型：分子、电路、光线。数对不对、差在哪、导师用错了退不退回、学习者能不能自己动手。 */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import type { Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { checkTex } from '../../src/host/lecture/tools.js'
import { toSpec } from '../../src/host/lecture/tool-spec.js'
import { checkSteps, elementsOf } from '../../src/model/lecture/check.js'
import { salvage } from '../../src/model/lecture/salvage.js'
import { circuitStart, levelOf, solve } from '../../src/model/lecture/circuit.js'
import { guessFits, inviteOf, nailed, verdictText } from '../../src/model/lecture/guess.js'
import { stateSummary } from '../../src/model/lecture/guide.js'
import { adjusted } from '../../src/model/lecture/live.js'
import { middleOf, MOLECULES, placed, spread } from '../../src/model/lecture/molecule.js'
import { bend } from '../../src/model/lecture/ray.js'
import { ActionSchema } from '../../src/model/lecture/schema.js'
import type { Action, CircuitAction, Guess, LectureView, MoleculeAction, RayAction, Segment, Step } from '../../src/model/lecture/types.js'
import { LecturePlayer } from '../../src/client/lecture/player.js'
import { setBoardPrefs } from '../../src/client/lecture/prefs.js'
import { Board } from '../../src/client/lecture/views/board.js'
import { setLocale } from '../../src/client/text.js'

const water: MoleculeAction = { type: 'molecule', id: 'water', formula: 'H2O', guess: '两个氢会站在哪边？' }
const pair: CircuitAction = { type: 'circuit', id: 'two', wiring: 'series', volts: 6, ohms: [20, 20], guess: '它们会多亮？' }
const ray: RayAction = { type: 'ray', id: 'ray', from: 'air', to: 'water', angle: 50, guess: '光会往哪走？' }
const step = (say: string, action?: Action): Step => ({ say, ...(action ? { do: action } : {}) })
const intro = step('先看这个。', { type: 'write', id: 'w', text: '题目' })
const zh = (action: MoleculeAction | CircuitAction | RayAction, guess: Guess): string => verdictText(action, guess, 'zh')

describe('数是对的', () => {
  it('分子的夹角和键长就是 NIST 的那几个数', () => {
    expect(Object.fromEntries(Object.entries(MOLECULES).map(([key, { length, angle }]) => [key, [length, angle]]))).toEqual({ H2O: [95.8, 104.5], H2S: [133.6, 92.1], CO2: [116.2, 180], SO2: [143.2, 119.5], NO2: [119.3, 134.1], O3: [127.8, 116.8] })
    for (const facts of Object.values(MOLECULES)) expect(spread(...placed(facts))).toBeCloseTo(facts.angle)
    // 数出中间那个原子外面的电子：成键用掉的，加上没用上的，一个不多一个不少
    const outer = { H: 1, C: 4, N: 5, O: 6, S: 6 }
    expect(MOLECULES.H2O.spare.reduce<number>((sum, one) => sum + one, 0) + 2 * MOLECULES.H2O.order).toBe(outer.O)
    expect(MOLECULES.CO2.spare.reduce<number>((sum, one) => sum + one, 0) + 2 * MOLECULES.CO2.order).toBe(outer.C)
    expect(MOLECULES.SO2.spare.reduce<number>((sum, one) => sum + one, 0) + 2 * MOLECULES.SO2.order).toBe(outer.S)
  })
  it('跨过正右边也量得对；摆成直线时朝下', () => {
    expect(spread(-170, 175)).toBe(15)
    expect(middleOf(-20, 40)).toBeCloseTo(10)
    expect(middleOf(180, 0)).toBeCloseTo(90)
    expect(middleOf(0, 180)).toBeCloseTo(90)
  })
  it('串联：电流一样大，电压分着用，断一处全灭', () => {
    const { lamps, total } = solve([20, 20], circuitStart(pair))
    expect(lamps.map(({ amps }) => amps)).toEqual([0.15, 0.15])
    expect([total, lamps[0]!.share, levelOf(lamps[0]!)]).toEqual([0.15, 0.25, 1])
    expect(solve([20, 20], { ...circuitStart(pair), out: [1] })).toEqual({ lamps: [{ amps: 0, share: 0 }, { amps: 0, share: 0 }], total: 0 })
    // 用掉的功率加起来，等于电池给出来的
    const mixed = solve([10, 30], { wiring: 'series', volts: 12, out: [], closed: true })
    expect([10, 30].reduce((sum, ohm, i) => sum + mixed.lamps[i]!.amps ** 2 * ohm, 0)).toBeCloseTo(12 * mixed.total)
  })
  it('并联：各走各的路，拧下一个，另一个照旧', () => {
    const both = solve([20, 30], { wiring: 'parallel', volts: 6, out: [], closed: true })
    expect(both.lamps.map(({ amps }) => amps)).toEqual([0.3, 0.2])
    expect(both.total).toBeCloseTo(0.5)
    expect(solve([20, 30], { wiring: 'parallel', volts: 6, out: [1], closed: true }).lamps).toEqual([{ amps: 0, share: 0 }, { amps: 0.2, share: 1 }])
    expect(solve([20, 30], { wiring: 'parallel', volts: 6, out: [], closed: false }).total).toBe(0)
  })
  it('折射：课本上的几个数；来回走的是同一条路', () => {
    expect(bend({ from: 'air', to: 'water', angle: 50 }).out).toBeCloseTo(35.08, 1)
    expect(bend({ from: 'air', to: 'glass', angle: 30 }).out).toBeCloseTo(19.2, 1)
    expect(bend({ from: 'water', to: 'air', angle: 35.08 }).out).toBeCloseTo(50, 1)
    expect(bend({ from: 'water', to: 'air', angle: 10 }).critical).toBeCloseTo(48.6, 1)
    expect(bend({ from: 'diamond', to: 'air', angle: 10 }).critical).toBeCloseTo(24.4, 1)
    expect(bend({ from: 'air', to: 'water', angle: 50 }).critical).toBeNull()
  })
  it('反射：直着照玻璃弹回百分之四，超过临界角全弹回来', () => {
    expect(bend({ from: 'air', to: 'glass', angle: 0 })).toMatchObject({ out: 0 })
    expect(bend({ from: 'air', to: 'glass', angle: 0 }).back).toBeCloseTo(0.0426, 3)
    expect(bend({ from: 'water', to: 'air', angle: 48 }).out).not.toBeNull()
    expect(bend({ from: 'water', to: 'air', angle: 49 })).toMatchObject({ out: null, back: 1 })
  })
})

describe('差在哪', () => {
  it('分子：直的摆成弯的、弯的摆成直的、张得太开、摆中了；整个转个方向不算错', () => {
    expect(zh(water, [180, 0])).toBe('你摆成了一条直线。其实它是弯的，夹角 104.5 度。')
    expect(zh(water, [150, 0])).toContain('张得太开：你摆的是 150 度')
    expect(zh(water, [90, 0])).toContain('夹得太紧')
    expect(zh(water, [-37, -142])).toContain('你几乎摆中了')
    expect(zh({ ...water, formula: 'CO2' }, [30, 150])).toBe('你摆成了弯的，夹角 120 度。其实它是一条直线。')
  })
  it('电路：说清楚是哪个灯，猜成什么、其实什么；拧下来的不算', () => {
    expect(zh(pair, [1, 1])).toBe('你猜对了。')
    expect(zh(pair, [2, 1])).toBe('你猜灯 1 会一样亮，其实比单独接一个时暗。')
    expect(zh(pair, [2, 2])).toBe('你猜灯 1 和灯 2 会一样亮，其实比单独接一个时暗。')
    expect(zh({ ...pair, wiring: 'parallel', out: [1] }, [0, 0])).toBe('你猜灯 2 会灭，其实和单独接一个时一样亮。')
    expect(zh({ ...pair, out: [1] }, [0, 2])).toBe('你猜灯 2 会一样亮，其实不亮。')
  })
  it('光线：直穿、偏反了、偏多了、弹回去了、折回来那一侧', () => {
    expect(zh(ray, [50])).toBe('你画的是直直穿过去。其实它会拐弯，往虚线那边靠，从 50 度变成 35.1 度。')
    expect(zh(ray, [70])).toContain('你画的是往虚线外面偏，其实是往虚线那边靠')
    expect(zh(ray, [20])).toContain('拐的方向对了，只是拐多了')
    expect(zh(ray, [130])).toContain('大部分光钻进了水里')
    expect(zh(ray, [-30])).toContain('折回了它来的那一侧')
    expect(zh(ray, [36])).toContain('你几乎画中了')
  })
  it('出不去的光：猜它钻出去、猜它弹回来、弹的角度差一点', () => {
    const out: RayAction = { ...ray, from: 'water', to: 'air', angle: 60 }
    expect(zh(out, [80])).toContain('一点都没出去，全都反射回水里了')
    expect(zh(out, [120])).toContain('你画对了')
    expect(zh(out, [160])).toContain('弹回来的角和射过来的角一样大，都是 60 度')
  })
  it('中英说的是一回事；不打分', () => {
    for (const [action, guess] of [[water, [180, 0]], [pair, [2, 2]], [ray, [70]]] as const) {
      expect(verdictText(action, guess, 'en')).toMatch(/really/)
      expect(nailed(action, guess)).toBe(false)
      for (const locale of ['zh', 'en'] as const) expect(verdictText(action, guess, locale)).not.toMatch(/分数|正确率|score|%|掌握/)
    }
  })
  it('收到的猜测对不上这张图就不收', () => {
    expect([guessFits(water, [10, 120]), guessFits(water, [10]), guessFits(pair, [2, 1]), guessFits(pair, [3, 1]), guessFits(ray, [35]), guessFits(ray, [NaN]), guessFits({ ...ray, guess: undefined }, [35])]).toEqual([true, false, true, false, true, false, false])
  })
})

describe('导师用错了就退回', () => {
  const problems = (steps: Step[], kind: 'lesson' | 'answer' = 'lesson'): string[] => checkSteps({ kind, steps, onBoard: new Map(), checkTex }).map(({ message }) => message)
  it('放对了没话说', () => {
    expect(problems([intro, step('夹角是 104.5 度。', water), step('看这两团电子。', { type: 'adjust', target: 'water', show: ['pairs'] })])).toEqual([])
    expect(problems([intro, step('讲。', pair), step('讲。', { type: 'adjust', target: 'two', wiring: 'parallel', out: [] })])).toEqual([])
    expect(problems([intro, step('讲。', ray), step('讲。', { type: 'adjust', target: 'ray', from: 'water', to: 'air' })])).toEqual([])
  })
  it('说的数和图上的不一样：告诉它图上是多少', () => {
    expect(problems([intro, step('两个氢的夹角是 109 度。', water)])).toEqual([])
    expect(problems([intro, step('两个氢的夹角是 95 度。', water)])[0]).toContain('H2O, angle 104.5 degrees')
    expect(problems([step('水烧到 100 度就开了。', { ...water, guess: undefined })])).toEqual([])
    expect(problems([intro, step('光从 50 度变成了 40 度。', ray)])[0]).toContain('in at 50 degrees, out at 35.1 degrees')
    expect(problems([intro, step('电流是 0.3 A。', pair)])[0]).toContain('bulb 1 0.15 A')
    expect(problems([intro, step('现在电流是 0.15 A。', pair), step('换成并联，每个灯都是 0.3 A。', { type: 'adjust', target: 'two', wiring: 'parallel' })])).toEqual([])
  })
  it('动错了：没有这个模型、这种模型动不了、什么都没改、灯没那么多、两边成了同一种东西', () => {
    const after = (action: Action): string => problems([intro, step('讲。', ray), step('讲。', action)])[0] ?? ''
    expect(after({ type: 'adjust', target: 'w', angle: 20 })).toContain('available: "ray"')
    expect(after({ type: 'adjust', target: 'ray', wiring: 'series' })).toContain('wiring does not apply to a ray; use angle, from, to')
    expect(after({ type: 'adjust', target: 'ray' })).toContain('say what changes')
    expect(after({ type: 'adjust', target: 'ray', to: 'air' })).toContain('must be different')
    expect(problems([step('讲。', { ...pair, guess: undefined, out: [3] })])[0]).toContain('from 1 to 2')
  })
  it('名字里漏了答案、没什么可猜的，就不让猜；改不对时图照画', () => {
    expect(problems([intro, step('讲。', { ...water, label: '弯弯的水分子' })])[0]).toContain('gives the shape away')
    expect(problems([intro, step('讲。', { ...water, label: '水 104.5°' })])[0]).toContain('gives the shape away')
    expect(problems([intro, step('讲。', { ...ray, angle: 0 })])[0]).toContain('does not bend')
    expect(problems([intro, step('讲。', { ...pair, out: [1, 2] })])[0]).toContain('nothing to guess')
    const kept = salvage({ kind: 'lesson', steps: [intro, step('讲。', { ...ray, angle: 5 })], onBoard: new Map(), checkTex })
    expect([kept.dropped, inviteOf(kept.steps[1]!.do)]).toEqual([[], undefined])
  })
  it('前面几段动过的，后面接着动时记得', () => {
    const board = elementsOf([{ steps: [step('讲。', ray), step('讲。', { type: 'adjust', target: 'ray', from: 'water', to: 'air' })] }])
    expect(board.get('ray')).toMatchObject({ from: 'water', to: 'air', angle: 50 })
    expect(adjusted(pair, { type: 'adjust', target: 'two', out: [2], angle: 3 })).toEqual({ ...pair, out: [2] })
  })
  it('写法不认得的退回；给模型看的说明书里有这四样', () => {
    expect(ActionSchema.safeParse({ type: 'molecule', id: 'm', formula: 'CH4' }).success).toBe(false)
    expect(ActionSchema.safeParse({ type: 'ray', id: 'r', from: 'air', to: 'water', angle: 95 }).success).toBe(false)
    expect(ActionSchema.safeParse({ type: 'circuit', id: 'c', wiring: 'series', volts: 6, ohms: [1, 1, 1, 1] }).success).toBe(false)
    const spec = JSON.stringify(toSpec(ActionSchema))
    for (const word of ['molecule', 'circuit', 'ray', 'adjust', 'diamond', 'parallel']) expect(spec).toContain(word)
  })
})

describe('告诉导师', () => {
  const at = '2026-12-25T00:00:00.000Z'
  it('图上的数、学习者摆成什么样，都写进状态里', () => {
    const segment: Segment = { v: 1, id: 's1', sessionId: 'x', seq: 1, kind: 'lesson', title: '光', createdAt: at, guesses: { ray: [70] }, steps: [intro, step('讲。', ray), step('讲。', { type: 'adjust', target: 'ray', from: 'water', to: 'air', angle: 60 })] }
    const view: LectureView = { lecture: { v: 1, sessionId: 'x', topic: '光', locale: 'zh', createdAt: at, cursor: { segmentId: 's1', step: 2 } }, segments: [segment] }
    const said = stateSummary(view)
    expect(said).toContain('ray (ray: water to air, in at 60 degrees, all of it reflects back, total reflection above 48.6 degrees)')
    expect(said).toContain('before seeing \\"ray\\" the learner tried it'.replaceAll('\\', ''))
  })
})

describe('画在白板上', () => {
  let box: HTMLDivElement
  let root: Root
  let player: LecturePlayer
  const guesses: [string, Guess][] = []
  const $ = (selector: string): HTMLElement | null => box.querySelector<HTMLElement>(selector)
  const click = (selector: string): void => act(() => { $(selector)!.dispatchEvent(new MouseEvent('click', { bubbles: true })); player.tick(5000) })
  const key = (el: Element, name: string, times = 1): void => { for (let i = 0; i < times; i += 1) act(() => { el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })) }) }
  const text = (): string => box.textContent ?? ''
  const Screen = (): React.ReactNode => <Board player={player} view={player.getView()} onReply={async () => undefined} />
  const show = (steps: Step[], settle = true): void => {
    const segment: Segment = { v: 1, id: 's1', sessionId: 'x', seq: 1, kind: 'lesson', title: '试', createdAt: '2026-12-25T00:00:00.000Z', steps }
    player.setInstant(true)
    player.setOffer(!settle)
    player.load([segment], { segmentId: 's1', step: settle ? steps.length - 1 : 0 })
    player.subscribe(() => root.render(<Screen />))
    act(() => root.render(<Screen />))
    if (!settle) act(() => player.skip())
  }
  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))
    Element.prototype.scrollTo = (() => undefined) as never
    setLocale('zh')
    setBoardPrefs({ trying: 'ask' })
    guesses.length = 0
    box = document.body.appendChild(document.createElement('div'))
    root = createRoot(box)
    player = new LecturePlayer({ onGuess: (_, target, guess) => { guesses.push([target, guess]) }, verdict: (action, guess) => verdictText(action, guess, 'zh') })
  })
  afterEach(() => { act(() => root.unmount()); player.dispose(); box.remove(); vi.unstubAllGlobals() })

  it('先猜浮力时右栏、浮沉状态、公式、读数都收起来，键盘能标、重来、插话、看对照、自己试再还原', () => {
    const other = step('先前的笔记。', { type: 'write', id: 'note', text: '先前写过的答案' })
    show([other, step('排水量是 0.6 L。', { type: 'physics', model: 'buoyancy', id: 'block', guess: '停稳时中心在哪儿？' }),
      step('看刚松手的时候。', { type: 'tune', target: 'block', at: 0, focus: 'lift' })], false)
    const noHints = (): void => {
      expect($('.dt2-lab-tools, .dt2-lab-notes, .dt2-wb-col, [data-force], [data-spot=lab-formula], .dt2-wb-turn-note')).toBeNull()
      expect(box.innerHTML).not.toMatch(/先前写过的答案|漂浮|浸没 60|排液|5\.88|0\.6 L|已掌握/)
    }
    noHints()
    click('[data-dt2-wb-act=try-first]')
    expect($('[data-dt2-wb-act=reveal]')).toHaveProperty('disabled', true)
    key($('[data-guess-axis=y]')!, 'Home')
    expect($('[data-student-mark]')?.dataset.studentMark).toBe('-18')
    click('[data-dt2-wb-act=redo-guess]')
    expect($('[data-dt2-wb-act=reveal]')).toHaveProperty('disabled', true)
    key($('[data-guess-axis=y]')!, 'PageUp', 8)
    expect($('[data-student-mark]')?.dataset.studentMark).toBe('-6')
    act(() => player.interrupt())
    noHints()
    act(() => player.resume())
    noHints()
    expect($('[data-student-mark]')?.dataset.studentMark).toBe('-6')
    click('[data-dt2-wb-act=reveal]')
    expect(guesses).toEqual([['block', [-6]]])
    expect($('.dt2-wb-turn-note')?.textContent).toMatch(/水面下方 1 cm.*高 5 cm.*浮力/)
    expect(text()).not.toContain('先前写过的答案')
    expect($('[data-student-mark]')?.dataset.studentMark).toBe('-6')
    click('.dt2-lab header button[aria-label="自己试试"]')
    expect($('.dt2-lab-tools')).toHaveProperty('hidden', false)
    key($('input[aria-label="物体密度"]')!, 'ArrowRight')
    expect($('.dt2-lab header button[aria-label="回到板书"]')?.hasAttribute('data-dt2-restore')).toBe(true)
    click('.dt2-lab header button[aria-label="回到板书"]')
    expect($('.dt2-lab-tools:not([hidden]), .dt2-lab [data-dt2-restore]')).toBeNull()
    expect($('[data-student-mark]')?.dataset.studentMark).toBe('-6')
    act(() => player.skip())
    expect(text()).toContain('先前写过的答案')
    expect($('[data-student-mark],.dt2-wb-turn-note')).toBeNull()
    expect($('[data-force=lift]')?.textContent).toMatch(/浮力.*9.80 N/)
    expect($('[data-force=weight]')?.textContent).toBe('重力')
  })
  it('平抛只画已经飞过的轨迹，未揭晓时连读屏文本也不带射程', () => {
    setBoardPrefs({ trying: 'try' })
    show([intro, step('落在 40 m 处。', { type: 'physics', id: 'ball', model: 'projectile', guess: '球落在哪儿？',
      params: [{ key: 'angle', value: 0 }, { key: 'height', value: 20 }, { key: 'speed', value: 20 }, { key: 'gravity', value: 10 }] })], false)
    expect($('[data-spot=mv-future], [data-spot=mv-trail], [data-spot=mv-span], .dt2-lab-tools')).toBeNull()
    expect(box.innerHTML).not.toMatch(/射程|落在 40|40 m 处/)
    key($('[data-guess-axis=x]')!, 'PageUp', 30)
    expect($('[data-student-mark]')?.dataset.studentMark).toBe('30')
    click('[data-dt2-wb-act=reveal]')
    expect(guesses).toEqual([['ball', [30]]])
    expect($('[data-spot=mv-trail]')).not.toBeNull()
    expect($('[data-student-mark]')?.dataset.studentMark).toBe('30')
    expect($('.dt2-wb-turn-note')?.textContent).toMatch(/40 m.*10 m/)
  })
  it('直接听不虚构一次猜测，弹簧停在第一次反向的位置', () => {
    show([intro, step('木块的位移。', { type: 'physics', model: 'spring', id: 'block', guess: '第一次在哪儿反向？',
      params: [{ key: 'amplitude', value: 0.6 }] })], false)
    expect(text()).not.toMatch(/−A|最大压缩|机械能/)
    click('[data-dt2-wb-act=just-listen]')
    expect(guesses).toEqual([['block', null]])
    expect($('[data-spot=mv-spring-value]')?.textContent).toMatch(/[-−]0.6 m/)
    expect($('[data-student-mark],.dt2-wb-turn-note')).toBeNull()
    expect($('.dt2-lab-tools')).toHaveProperty('hidden', true)
  })
  it('平衡只写一次等式，两个力仍各自有箭头和名称', () => {
    show([step('看平衡。', { type: 'physics', model: 'buoyancy', id: 'block', focus: 'balance' })])
    expect($('[data-force=lift]')?.textContent).toBe('浮力')
    expect($('[data-force=weight]')?.textContent).toBe('重力')
    expect($('.dt2-lab-stage')?.textContent?.match(/5\.88/g)).toHaveLength(1)
    expect($('.dt2-lab-stage')?.textContent).toMatch(/浮力 = 重力 = 5\.88 N/)
  })
  it('改用酒精后提示和刻度用液面。松开后才给读数，改过的滑块不抹掉老师的 790', () => {
    show([intro, step('比一比。', { type: 'physics', model: 'buoyancy', id: 'glass',
      params: [{ key: 'fluid', value: 790 }, { key: 'g', value: 10 }],
      at: 5, guess: '5 秒后，中心在哪里？' })], false)
    expect(text()).toContain('计入液体阻力')
    expect(text()).toContain('790 kg/m³')
    expect(text()).not.toContain('排液')
    click('[data-dt2-wb-act=try-first]')
    key($('[data-guess-axis]')!, 'Enter')
    expect(text()).toContain('液面下方 10 cm')
    click('[data-dt2-wb-act=reveal]')
    expect($('.dt2-wb-turn-note')?.textContent).toMatch(/5 秒后.*液面/)
    click('.dt2-lab header button')
    const fluid = () => $('input[aria-label="液体密度"]') as HTMLInputElement
    expect(fluid().value).toBe('790')
    expect(fluid().step).toBe('any')
    key(fluid(), 'ArrowRight')
    expect(fluid().value).toBe('800')
    click('.dt2-lab header button')
    expect(text()).toContain('790 kg/m³')
    expect($('[data-student-mark]')?.dataset.studentMark).toBe('-10')
  })
  it('自己试时倒回半程，轨迹只到球的位置，地面不预告射程', () => {
    show([step('落地。', { type: 'physics', id: 'ball', model: 'projectile', at: 'landing',
      params: [{ key: 'height', value: 20 }, { key: 'angle', value: 0 }, { key: 'speed', value: 20 }, { key: 'g', value: 10 }] })])
    click('.dt2-lab header button')
    expect($('[data-spot=mv-span]')?.textContent).toContain('射程 = 40 m')
    const input = $('.dt2-lab-time input')!
    const jump = (t: string) => act(() => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, t)
      input.dispatchEvent(new Event('input', { bubbles: true }))
    })
    jump('1')
    expect($('[data-spot=mv-span],[data-spot=mv-future]')).toBeNull()
    expect($('[data-spot=mv-x]')?.textContent).toContain('x = 20 m')
    expect($('[data-spot=mv-trail]')).not.toBeNull()
    jump('0')
    expect($('[data-spot=mv-span],[data-spot=mv-future],[data-spot=mv-trail]')).toBeNull()
  })
  it('同一水槽可以自己调密度、拖回起点，回到讲课时恢复原值', () => {
    const steps = [step('水里。', { type: 'physics', id: 'tank', model: 'buoyancy', at: 0 }), step('浮稳。', { type: 'tune', target: 'tank', at: 5 })]
    show(steps)
    expect(box.querySelectorAll('[data-model=buoyancy]')).toHaveLength(1)
    expect(text()).toContain('漂浮')
    const change = (query: string, value: string): void => {
      const input = $(query)!
      act(() => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
        input.dispatchEvent(new Event('input', { bubbles: true }))
      })
    }
    expect($('.dt2-lab-tools')).toHaveProperty('hidden', true)
    click('.dt2-lab header button[aria-label="自己试试"]')
    expect($('.dt2-lab-tools')).toHaveProperty('hidden', false)
    expect($('.dt2-lab-observation')!.textContent).toContain('松开手')
    expect($('[data-grab="centre"]')?.getAttribute('aria-valuenow')).toBe('-10')
    click('.dt2-lab-switch[aria-label="读数"]')
    expect($('.dt2-lab-notes')).toHaveProperty('hidden', false)
    change('input[aria-label="物体密度"]', '1400')
    expect(text()).toContain('沉底')
    expect(text()).toContain('支持力')
    change('.dt2-lab-time input', '0')
    expect(text()).toContain('下沉')
    click('.dt2-lab header button')
    expect(text()).toContain('漂浮')
    expect($('input[aria-label="物体密度"]')).toHaveProperty('value', '600')
    expect(steps[0]!.do).not.toHaveProperty('params')
    expect($('.dt2-lab-tools')).toHaveProperty('hidden', true)
  })
  it('键盘可直接操作红绳结。走两次 ¼ 周期后，回到板书仍是波峰', () => {
    show([step('波峰到了。', { type: 'physics', id: 'rope', model: 'wave', at: 'crest' })])
    const time = (): number => Number(($('.dt2-lab-time input') as HTMLInputElement).value)
    const crest = time()
    expect(crest).toBeCloseTo(11 / 12)
    const knot = $('[data-grab=time]')!
    expect(knot.getAttribute('role')).toBe('slider')
    key(knot, 'ArrowRight')
    expect(time()).toBeGreaterThan(crest)
    expect($('.dt2-lab-tools')).toHaveProperty('hidden', false)
    click('.dt2-lab-step')
    expect(time()).toBeCloseTo(crest)
    click('.dt2-lab-step')
    expect(time()).toBeCloseTo(crest + 0.25)
    expect($('[data-spot=lab-crest-position]')!.textContent).toBe('2.75 m')
    expect($('.dt2-lab-observation')!.textContent).toContain('2.75 m')
    click('.dt2-lab-step')
    expect(time()).toBeCloseTo(crest + 0.5)
    expect($('.dt2-lab-observation')!.textContent).toContain('2 m')
    click('.dt2-lab header button[aria-label="回到板书"]')
    expect(time()).toBeCloseTo(crest)
    expect($('.dt2-lab-tools')).toHaveProperty('hidden', true)
  })
  it('分子：没猜以前看不到角度；键盘也能摆；看真的以后写着差在哪，出处也写着', () => {
    show([intro, step('讲。', water)], false)
    expect(text()).not.toContain('104.5')
    click('[data-dt2-wb-act="try-first"]')
    expect($('[data-dt2-wb-act="reveal"]')).toHaveProperty('disabled', true)
    const [one, two] = [...box.querySelectorAll('.dt2-wb-grab')]
    expect(one!.getAttribute('aria-valuetext')).toBe('?')
    key(one!, 'ArrowLeft'); key(two!, 'ArrowRight')
    click('[data-dt2-wb-act="reveal"]')
    expect(guesses).toEqual([['water', [180, 0]]])
    expect(text()).toContain('你摆成了一条直线。其实它是弯的，夹角 104.5 度。')
    expect(text()).toContain('104.5°')
    expect(text()).toContain('NIST')
  })
  it('分子：几个开关能自己点；导师再动就听导师的', () => {
    show([intro, step('讲。', { ...water, guess: undefined }), step('讲。', { type: 'adjust', target: 'water', show: ['pairs'] })])
    expect([box.querySelectorAll('.dt2-wb-lobe').length, $('.dt2-wb-angle')]).toEqual([2, null])
    click('[data-dt2-wb-show="charge"]')
    expect([...box.querySelectorAll('.dt2-wb-sign text')].map((el) => el.textContent)).toEqual(['δ−', 'δ+', 'δ+'])
    click('[data-dt2-wb-show="pairs"]')
    expect(box.querySelectorAll('.dt2-wb-lobe').length).toBe(0)
  })
  it('二氧化碳没有多出来的电子，也就没有那个开关', () => {
    show([intro, step('讲。', { type: 'molecule', id: 'c', formula: 'CO2', show: ['angle', 'charge'] })])
    expect($('[data-dt2-wb-show="pairs"]')).toBeNull()
    expect(text()).toContain('180°')
    expect(text()).toContain('正负刚好抵消')
  })
  it('电路：猜之前开关断着、不写电流；选「直接听」就直接亮', () => {
    show([intro, step('讲。', pair)], false)
    expect([$('.dt2-wb-switch')!.hasAttribute('data-closed'), box.querySelectorAll('.dt2-wb-flow').length, text().includes(' A')]).toEqual([false, 0, false])
    click('[data-dt2-wb-act="just-listen"]')
    expect(guesses).toEqual([['two', null]])
    expect($('.dt2-wb-switch')!.hasAttribute('data-closed')).toBe(true)
    expect(text()).toContain('灯 1 0.15 A')
  })
  it('电路：给每个灯选一个，再看真的', () => {
    show([intro, step('讲。', pair)], false)
    click('[data-dt2-wb-act="try-first"]')
    click('[data-dt2-wb-level="1-2"]')
    expect($('[data-dt2-wb-act="reveal"]')).toHaveProperty('disabled', true)
    click('[data-dt2-wb-level="2-1"]')
    click('[data-dt2-wb-act="reveal"]')
    expect(guesses).toEqual([['two', [2, 1]]])
    expect(text()).toContain('你猜灯 1 会一样亮，其实比单独接一个时暗。')
  })
  it('电路：拧下一个，串联全灭，并联另一个照亮；能还原', () => {
    show([intro, step('讲。', { ...pair, guess: undefined })])
    click('[data-dt2-wb-bulb="1"]')
    expect(text()).toContain('灯 2 0 A')
    click('[data-dt2-wb-wiring="parallel"]')
    expect(text()).toContain('灯 2 0.30 A')
    key($('[data-dt2-wb-gate]')!, 'Enter')
    expect(text()).toContain('灯 2 0 A')
    click('.dt2-wb-play .dt2-btn-link')
    expect(text()).toContain('灯 2 0.15 A')
  })
  it('光线：没猜以前没有折射光；猜完写着差在哪；自己转激光笔，转过头就全反射', () => {
    show([intro, step('讲。', ray)], false)
    expect(text()).not.toContain('35.1')
    click('[data-dt2-wb-act="try-first"]')
    key($('.dt2-wb-aim')!, 'ArrowRight')
    click('[data-dt2-wb-act="reveal"]')
    expect(guesses).toEqual([['ray', [50]]])
    expect(text()).toContain('你画的是直直穿过去')
    expect(text()).toContain('射进来 50°，拐成 35.1°')
    click('[data-dt2-wb-swap]')
    expect(text()).toContain('超过 48.6°，光一点都出不去')
    expect(text()).not.toContain('你画的是直直穿过去')
    key($('.dt2-wb-grab')!, 'ArrowLeft', 10)
    expect(text()).toContain('射进来 40°，拐成 59°')
  })
  it('光线：两边选成一样的，就当是对调', () => {
    show([intro, step('讲。', { ...ray, guess: undefined })])
    const from = $('[data-dt2-wb-stuff="from"]') as HTMLSelectElement
    act(() => { from.value = 'water'; from.dispatchEvent(new Event('change', { bubbles: true })) })
    expect([from.value, ($('[data-dt2-wb-stuff="to"]') as HTMLSelectElement).value]).toEqual(['water', 'air'])
  })
})
