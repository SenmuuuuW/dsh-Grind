/** 单位、三角、求导、积分、解方程，和图旁边写的名字：错的抓到，对的一条也不能冤枉。 */
import { describe, expect, it } from 'vitest'

import { wrongCalculus, wrongRoots, wrongUnits } from '../src/model/sums/calculus.js'
import { wrongNames } from '../src/model/lecture/check-names.js'
import { wrongWork } from '../src/model/lecture/worked.js'
import type { Step } from '../src/model/lecture/types.js'

const step = (say: string, action: unknown): Step => ({ say, do: action }) as unknown as Step

describe('带单位、带三角的算式', () => {
  it.each(['4\\times 10=50\\,\\mathrm{N}', 'G=mg=4\\times 10=50\\,\\mathrm{N}', '40\\sin 30^\\circ=25\\,\\mathrm{N}', 'v=\\frac{100\\,\\text{m}}{20\\,\\text{s}}=6\\,\\text{m/s}'])('%s：算错了', (tex) => {
    expect(wrongUnits(tex)).not.toEqual([])
  })
  it.each(['4\\times 10=40\\,\\mathrm{N}', '40\\sin 30^\\circ=20\\,\\mathrm{N}', '5\\times 10\\times\\sin 37^\\circ=30\\,\\text{N}', '3\\,\\text{km}=3000\\,\\text{m}', '72\\,\\text{km/h}=20\\,\\text{m/s}',
    'I=\\frac{12\\,\\text{V}}{4\\,\\Omega}=3\\,\\text{A}', '0.5\\,\\text{h}=30\\,\\text{min}', '\\sin 30=0.5', 'E=\\frac12\\times2\\,\\text{kg}\\times(3\\,\\text{m/s})^2=9\\,\\text{J}'])('%s：不冤枉', (tex) => {
    expect(wrongUnits(tex)).toEqual([])
  })
})

describe('求导和积分', () => {
  it.each([[["(x^3)'=2x^2"]], [['f(x)=x^3-3x', "f'(x)=3x^2-2"]], [['f(x)=x^2+1', "f'(2)=5"]], [['y=\\sin x', '\\frac{dy}{dx}=-\\cos x']], [['\\int_0^2 x^2\\,dx=4']], [['\\int 2x\\,dx=x^3+C']]])('%j：错了', (all) => {
    expect(wrongCalculus(all)).not.toEqual([])
  })
  it.each([[["(x^3)'=3x^2"]], [['f(x)=x^3-3x', "f'(x)=3x^2-3=0"]], [['f(x)=x^2+1', "f'(2)=4"]], [['y=\\sin x', '\\frac{dy}{dx}=\\cos x']], [['\\int_0^2 x^2\\,dx=\\frac{8}{3}\\approx 2.67']],
    [['\\int 2x\\,dx=x^2+C']], [['f(x)=x^2', 'f(x)=x^3', "f'(x)=2x"]], [['f(x)=ax^2', "f'(x)=2ax"]], [["s'(t)=v(t)"]]])('%j：不冤枉', (all) => {
    expect(wrongCalculus(all)).toEqual([])
  })
})

describe('解方程', () => {
  it('写出来的解，代回上一行要成立', () => {
    expect(wrongRoots([{ tex: '2x+1=7' }, { tex: 'x=4', why: '移项再除以 2' }])).not.toEqual([])
    expect(wrongRoots([{ tex: '2x+1=7' }, { tex: 'x=3', why: '移项再除以 2' }])).toEqual([])
  })
  it('另外代一个数、方程里不止一个未知数的，都不管', () => {
    expect(wrongRoots([{ tex: '2x+1=7' }, { tex: 'x=1', why: '先取 x = 1 试试' }])).toEqual([])
    expect(wrongRoots([{ tex: '2x+y=7' }, { tex: 'x=1', why: '由上一问' }])).toEqual([])
  })
})

describe('卡片上写的式子也核对', () => {
  it.each([
    [{ type: 'table', id: 't', rows: [['量', '值'], ['总数', '$3\\times 7=22$']] }],
    [{ type: 'versus', id: 'v', left: { title: '甲', points: ['$3\\times 7=22$', '好'] }, right: { title: '乙', points: ['二', '三'] } }],
    [{ type: 'brace', id: 'b', title: '甲', items: [{ label: '$3\\times 7=22$' }, { label: '乙' }] }],
    [{ type: 'term', id: 'w', word: '积', def: '相乘，比如 $3\\times 7=22$' }],
  ])('%j', (action) => { expect(wrongWork([step('看这里。', action)])).not.toEqual([]) })
  it('摆出来当错例的不管', () => {
    expect(wrongWork([step('比一比。', { type: 'versus', id: 'v', left: { title: '错误写法', points: ['$(x^2)\'=x$', '$3\\times 7=22$'] }, right: { title: '正确写法', points: ['$3\\times 7=21$', '好'] } })])).toEqual([])
  })
})

describe('图和旁边写的名字', () => {
  const plot = (label: string, more = {}): Step => step('画出来。', { type: 'plot', id: 'p', fn: 'x^2', xMin: -3, xMax: 3, label, ...more })
  it('名字写的式子和画的不是一条', () => {
    expect(wrongNames([], [plot('y = x³')])).toHaveLength(1)
    expect(wrongNames([], [plot('y = x²'), step('再来一条。', { type: 'curve', target: 'p', fn: 'x', label: 'y=2x' })])).toHaveLength(1)
  })
  it.each(['y = x²', '$f(x)=x^2$', '抛物线', 'Q = 40 − 2P', 'y = ax²', 'y = x²（开口向上）'])('%s：不冤枉', (label) => { expect(wrongNames([], [plot(label)])).toEqual([]) })
  it('涂的那块标的数要和积出来的一样；换了单位、分数写法都行', () => {
    const area = (label: string): Step => step('这块。', { type: 'area', target: 'p', from: 0, to: 2, label })
    expect(wrongNames([], [plot('抛物线'), area('面积 = 5')])).toHaveLength(1)
    for (const label of ['面积 = 8/3', 'S ≈ 2.67', '$\\frac{8}{3}$', '面积约 2.7', '从 0 到 2 这一块']) expect(wrongNames([], [plot('抛物线'), area(label)])).toEqual([])
  })
})
