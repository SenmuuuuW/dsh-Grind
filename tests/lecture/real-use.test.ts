import { describe, expect, it } from 'vitest'

import { areaName, areaOf, crossed, fnName, hits } from '../../src/client/lecture/views/plot-names.js'
import type { Element } from '../../src/model/lecture/check.js'
import { read, solve } from '../../src/model/lecture/chalk/incline-model.js'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'
import { compileExpr, throughPoints } from '../../src/model/lecture/expr.js'
import { plainMath } from '../../src/model/lecture/labels.js'
import { layoutPlot } from '../../src/model/lecture/layout.js'
import { dollared } from '../../src/model/lecture/loose.js'
import { broughtAlong } from '../../src/model/lecture/bring.js'
import { defOf } from '../../src/model/lecture/bits.js'
import { unechoed } from '../../src/model/lecture/echo.js'
import { unpictured } from '../../src/model/lecture/pictured.js'
import { endsOf, placesOf, rectOf, tagsOf } from '../../src/model/lecture/scene.js'
import { dotsClear } from '../../src/model/lecture/scene-view.js'
import type { ScenePart, Vec } from '../../src/model/lecture/scene.js'
import type { PlotAction, Step } from '../../src/model/lecture/types.js'

/** 下面几条都是用真导师上课时看到的毛病。 */
const none = new Map<string, Element>()
const step = (say: string, action: unknown): Step => ({ say, do: action }) as unknown as Step

describe('换一道题也要有这一道的图', () => {
  const spoken = [
    step('换一个电路：三条支路接在节点 A 上，第一条支路有电池。', { type: 'table', id: 't', rows: [['支路', '电流'], ['1', '2 A']] }),
    step('节点 A 上流进来的等于流出去的，看电阻那条支路。', { type: 'write', id: 'w', text: '$I_1+I_2=I_3$' }),
  ]
  it('只有表格和式子的，提醒一次', () => expect(unpictured({ kind: 'lesson', steps: spoken, onBoard: none })).toMatch(/step 1 speaks of how a circuit is connected/))
  it('画了，或者把板上那张搬回来，就不提', () => {
    const drawn = [...spoken, step('看图。', { type: 'chalk', id: 'c', domain: 'circuit', parts: [] })]
    expect(unpictured({ kind: 'lesson', steps: drawn, onBoard: none })).toBeUndefined()
    const board = new Map([['old', { id: 'old', type: 'chalk' } as unknown as Element]])
    expect(unpictured({ kind: 'lesson', steps: [...spoken, step('回到这张。', { type: 'point', target: 'old' })], onBoard: board })).toBeUndefined()
  })
  it('回答、补讲里新举的例子也要画；指着原来那张讲的不催', () => {
    const mend = [step('你三次都把两个电流相减。', { type: 'write', id: 'd', text: '共同的岔口' }), ...spoken]
    expect(unpictured({ kind: 'answer', steps: mend, onBoard: none })).toMatch(/at step 2/)
    expect(unpictured({ kind: 'answer', steps: [step('节点 A 上的支路电流，参考方向指向节点。', { type: 'write', id: 'x', text: '好' }), spoken[1]!], onBoard: none })).toBeUndefined()
    expect(unpictured({ kind: 'answer', steps: [...mend, step('看图。', { type: 'chalk', id: 'c', domain: 'circuit', parts: [] })], onBoard: none })).toBeUndefined()
  })
  it('留给他做的题：围成的区域、绕轴转出来的东西，一步里说清了题也要有图', () => {
    const task = (text: string, question: string): Step[] => [step('先热身。', { type: 'write', id: 'w', text }), step('等于下面哪一个？', { type: 'ask', question, options: ['$1$', '$2$'] })]
    expect(unpictured({ kind: 'lesson', steps: task('求曲线 $y=x^2$ 与直线 $y=3x-2$ 围成区域的面积。', '面积等于哪一个定积分？'), onBoard: none })).toMatch(/how the curves run.*plot with curve and area/)
    expect(unpictured({ kind: 'lesson', steps: task('由曲线 $y=x^2+1$ 围成的图形绕 $x$ 轴旋转，在 $x$ 处切出薄圆盘。', '薄圆盘的体积微元是哪一个？'), onBoard: none })).toMatch(/turned body.*kind revolve/)
    expect(unpictured({ kind: 'lesson', steps: task('先算 $2+3$。', '和是多少？'), onBoard: none })).toBeUndefined()
  })
  it('内存、调度、状态、分子、细胞也一样：说到两样却只有表格和式子，提醒画出来', () => {
    const told = (one: string, two: string): Step[] => [step(one, { type: 'table', id: 't', rows: [['a', 'b'], ['1', '2']] }), step(two, { type: 'write', id: 'w', text: '记下来' })]
    const say = (one: string, two: string): string | undefined => unpictured({ kind: 'lesson', steps: told(one, two), onBoard: none })
    expect(say('逻辑地址先拆成页号和页内偏移。', '拿页号查页表，得到物理块号。')).toMatch(/piece of memory lands where.*addressmap/)
    expect(say('先来先服务只看到达时间。', '等待时间等于开始时刻减到达时间。')).toMatch(/who runs when.*chalk flow/)
    expect(say('运行态的进程等磁盘，转成阻塞态。', '磁盘读完被唤醒，回到就绪态。')).toMatch(/which state leads to which/)
    expect(say('手性碳上连着羟基和氨基。', '亲核试剂从离去基团背面进来。')).toMatch(/atoms are joined/)
    expect(say('着丝粒排在赤道板上。', '染色单体被纺锤丝拉开。')).toMatch(/parts of the cell/)
    expect(say('细胞壁不是细胞膜以外的装饰。', '接着看别的。')).toBeUndefined()
  })
  it('只提一嘴名字的不算', () => expect(unpictured({ kind: 'lesson', steps: [step('电池也会老化。', { type: 'write', id: 'a', text: '慢慢变差' }), step('先记到这里。', { type: 'write', id: 'b', text: '好' })], onBoard: none })).toBeUndefined())
})

describe('词条卡里同一条公式只排一遍', () => {
  const tex = 'V=\\pi\\int_a^b\\left[R(x)^2-r(x)^2\\right]dx'
  it('定义末尾那条和底下的一样，去掉末尾的', () => {
    expect(defOf({ def: '在 x 处垂直于旋转轴切片，体积等于各薄圆环体积沿轴累加，即 V=π∫ₐᵇ[R(x)²−r(x)²] dx。', tex })).toBe('在 x 处垂直于旋转轴切片，体积等于各薄圆环体积沿轴累加。')
  })
  it('不一样的、只有公式的，原样留着', () => {
    const def = '体积等于各薄圆环体积沿轴累加，即 V=π∫ₐᵇ R(x)² dx。'
    expect(defOf({ def, tex })).toBe(def)
    expect(defOf({ def: '从旋转轴到外边缘的距离。', tex: 'R(x)=f(x)' })).toBe('从旋转轴到外边缘的距离。')
    expect(defOf({ def: '一种切片算法。' })).toBe('一种切片算法。')
  })
})

describe('题目不抄两遍', () => {
  const ask = step('动笔的第一步是什么？', { type: 'ask', question: '求曲线 $y=x^2$ 与直线 $y=x+6$ 围成区域的面积，第一步应该做什么？', options: ['a', 'b'] })
  const copied = step('最后一个热身。', { type: 'write', id: 'w', text: '**最后热身**：求曲线 $y=x^2$ 与直线 $y=x+6$ 围成区域的面积。\n第一步应该做什么？' })
  it('板上刚抄的和题卡一字不差：只留题卡，话照说', () => {
    expect(unechoed([copied, ask]).map((one) => one.do?.type)).toEqual([undefined, 'ask'])
    expect(unechoed([copied, ask])[0]).toEqual({ say: '最后一个热身。' })
  })
  it('抄的那份多了几行「外半径：？」也一样；数不一样的留着', () => {
    const ask2 = step('写出来。', { type: 'ask', question: '轮到你来做：求由曲线 $y=\\sqrt{x}$ 与直线 $y=x$ 围成的图形绕 $x$ 轴旋转所得旋转体的体积。写出外半径、内半径、体积积分，并算出结果。' })
    const task = (more = ''): Step => step('写下来。', { type: 'write', id: 'w', text: `**轮到你**\n求由 $y=\\sqrt{x}$ 与 $y=x$ 围成的图形绕 $x$ 轴旋转所得旋转体的体积。${more}\n- 外半径 $R(x)$：？\n- 内半径 $r(x)$：？\n- 体积 $V$：？` })
    expect(unechoed([task(), ask2])[0]!.do).toBeUndefined()
    expect(unechoed([task('取 5 cm。'), ask2])[0]!.do?.type).toBe('write')
  })
  it('写了题卡里没有的条件，或者后面还要圈它，都留着', () => {
    const givens = step('看条件。', { type: 'write', id: 'g', text: '两曲线交于 $x=1$ 和 $x=2$，且在 $[1,2]$ 上直线在上。' })
    expect(unechoed([givens, ask])[0]!.do?.type).toBe('write')
    expect(unechoed([copied, ask, step('回看。', { type: 'mark', target: 'w', style: 'circle' })])[0]!.do?.type).toBe('write')
  })
})

describe('嘴上说「图上」，图就得在眼前', () => {
  const board = new Map([['lens', { type: 'physics' }], ['task', { type: 'table' }]] as [string, Element][])
  const before = [{ steps: [step('先看这片镜片。', { type: 'physics', id: 'lens', model: 'lens' }), step('列出来。', { type: 'table', id: 'task', rows: [['a', 'b'], ['1', '2']] })] }]
  const calc = step('把数代进去。', { type: 'derive', id: 'd', lines: [{ tex: 'v=30' }] })
  const brings = (steps: Step[], had = before): unknown[] => broughtAlong(steps, had, board).map((one) => one.beside ?? null)
  it('这一段还没有图，把最近讲过的那张搬过来，只搬一次', () => {
    expect(brings([calc, step('图上像高与物高之比，该怎么算？', undefined), step('图上还有一处。', undefined)])).toEqual([null, { type: 'show', target: 'lens' }, null])
  })
  it('这一步、前面或下一步自己有图的，不搬；没有图可搬的，不动', () => {
    expect(brings([step('回到图上。', { type: 'show', target: 'lens' })])).toEqual([null])
    expect(brings([step('画在图上看看。', undefined), step('画。', { type: 'plot', id: 'p', fn: 'x' })])).toEqual([null, null])
    expect(brings([step('图上的点。', undefined)], [])).toEqual([null])
  })
  it('「地图上」「意图」不是说板上的图', () => {
    expect(brings([step('他家在地图上的 (−2, 1)。', undefined), step('这句话的意图在这里。', undefined)])).toEqual([null, null])
  })
})

describe('示意图里的字让开线', () => {
  const parts: ScenePart[] = [
    { id: 'a', is: 'dot', x: 20, y: 50, text: '甲' }, { id: 'b', is: 'dot', x: 80, y: 20, text: '乙' },
    { id: 'l', is: 'line', from: 'a', to: 'b' }, { id: 't', is: 'text', x: 50, y: 35, text: 'θ = 30°' },
  ]
  const places = placesOf(parts)
  const [from, to] = endsOf(parts[2]!, parts, places)!
  const over = (part: ScenePart, at: Vec): boolean => {
    const { x, y, w, h } = rectOf(part, at)
    return Array.from({ length: 401 }, (_, i) => ({ x: from.x + (to.x - from.x) * i / 400, y: from.y + (to.y - from.y) * i / 400 })).some((p) => p.x > x + 0.2 && p.x < x + w - 0.2 && p.y > y + 0.2 && p.y < y + h - 0.2)
  }
  it('压在线上的字挪开，挪得不远', () => {
    expect(over(parts[3]!, places.get('t')!)).toBe(true)
    const spot = tagsOf(parts, places).get('t')!
    expect(over(parts[3]!, spot)).toBe(false)
    expect(Math.hypot(spot.x - 50, spot.y - 35)).toBeLessThan(15)
  })
  it('没压着线的字不动', () => {
    const calm = parts.map((part) => (part.id === 't' ? { ...part, y: 60 } : part))
    expect(tagsOf(calm, placesOf(calm)).get('t')).toBeUndefined()
  })
  it('点的名字换到没有线的那一边', () => {
    const way = dotsClear(parts, places, 5).get('a')!.hands[0]!
    expect([-45, 0]).not.toContain(way)
  })
})

describe('坐标图上的名字', () => {
  it('没起名字的曲线照课本写', () => {
    expect(fnName('2*x - x^2')).toBe('y = 2x − x²')
    expect(fnName('x^3 - 3*x')).toBe('y = x³ − 3x')
  })
  it('面积上的字不压线', () => {
    const plot = layoutPlot({ type: 'plot', id: 'p', fn: 'x^3-4*x', xMin: -2.4, xMax: 2.4, label: '差' } as PlotAction, 560)
    const text = '从 −2 到 2：和为 0'
    const at = areaName(plot, { x: plot.toX(1), y: plot.toY(-1) }, text, [])
    const area = areaOf(at.x, at.y, 'middle', text)
    expect([crossed(plot, area), hits(area, [])]).toEqual([0, 0])
  })
})

describe('积分号、求和号的上下限', () => {
  it.each([['∫ₐᵇ [f(x)−g(x)] dx', '∫_{a}^{b}'], ['∑ᵢ₌₁ⁿ aᵢ', '∑_{i=1}^{n}'], ['$∫₀¹ x² dx$', '∫_{0}^{1}']])('%s 按公式排', (text, limits) => {
    expect(dollared(text)).toContain(limits)
    expect(dollared(text)).toMatch(/^\$.*\$$/)
  })
  it('图上写不了公式的地方还是小字符；代码不动', () => {
    expect(plainMath('∫ₐᵇ f(x) dx')).toBe('∫ₐᵇ f(x) dx')
    expect(dollared('`∫ₐᵇ`')).toBe('`∫ₐᵇ`')
  })
})

it('光滑的坡写了 μ = 0，不再说「还缺静摩擦条件」', () => {
  const scene = { at: 120, parts: [{ id: 'p', kind: 'plane', angle: 30, mu: 0, g: 10 }, { id: 'A', kind: 'block', on: 'p', m: 4, state: 'rest' }] } as unknown as Chalk
  expect(read(scene).decision).toBe('slide')
  expect(solve(scene).stage).toBe('down')
})

describe('一轮一轮数出来的数连成折线', () => {
  const window: PlotAction = { type: 'plot', id: 'w', fn: 'through(0,1, 1,2, 2,4, 3,8, 4,9, 5,10, 6,11)', xMin: 0, xMax: 6 }
  it('经过每一个点，中间走直线，两头之外没有值；写成一对一对的括号也认', () => {
    const fn = compileExpr(window.fn)
    expect([0, 2, 3, 3.5, 6].map(fn)).toEqual([1, 4, 8, 8.5, 11])
    expect([fn(-1), fn(7)].every(Number.isNaN)).toBe(true)
    expect(throughPoints('through((0,1), (1,2))')).toEqual([{ x: 0, y: 1 }, { x: 1, y: 2 }])
    expect(throughPoints('x^2')).toBeUndefined()
    for (const wrong of ['through(0,1,2)', 'through(0,1, 0,2)', 'through(0,a, 1,2)']) expect(() => compileExpr(wrong)).toThrow(/cannot read/)
  })
  it('刻度落在每一轮上，每个折点都画到', () => {
    const plot = layoutPlot(window, 540)
    expect(plot.xTicks).toEqual([0, 1, 2, 3, 4, 5, 6])
    expect(plot.points.some((one) => one !== null && Math.abs(one.x - plot.toX(3)) < 1e-6 && Math.abs(one.y - plot.toY(8)) < 1e-6)).toBe(true)
    expect(fnName(window.fn, 'cwnd')).toBe('cwnd')
  })
  it('说一轮翻一倍、到了门限只加 1，眼前只有表：问导师一次；画了折线就不问', () => {
    const table: Step = { say: '每过完一个 RTT 翻一倍，从 1 涨到 2、4、8。', do: { type: 'table', id: 't', rows: [['RTT', '0', '1', '2'], ['cwnd', '1', '2', '4']] } }
    const next: Step = { say: '到门限以后不再翻倍，每轮只加 1，涨得慢下来。', do: { type: 'write', id: 'n', text: '到门限后每次加 1' } }
    const onBoard = new Map<string, Element>()
    expect(unpictured({ kind: 'lesson', steps: [table, next], onBoard })).toContain('through(')
    expect(unpictured({ kind: 'lesson', steps: [table, { ...next, do: window }], onBoard })).toBeUndefined()
  })
})
