/** @vitest-environment jsdom */
/** 停下来问的时候，图和题要在同一屏；故意演示的错法，别写成老师讲错了。 */
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { orderBeats } from '../../src/model/lecture/order.js'
import { foldBoard } from '../../src/client/lecture/fold.js'
import { paired } from '../../src/client/lecture/views/ask.js'
import { typed } from '../../src/client/lecture/views/ask.js'
import { fitting } from '../../src/client/lecture/views/keep-clear.js'
import { fnName, ownName } from '../../src/client/lecture/views/plot-names.js'
import { Line, Roomy } from '../../src/client/ui/words.js'
import { SheetView } from '../../src/client/lecture/views/sheet.js'
import type { Segment } from '../../src/model/lecture/types.js'

describe('图和题同屏', () => {
  it('放得下就不动，差一点就缩一点，最多缩到六成多，太挤的不折腾', () => {
    expect([fitting(600, 300, 250), fitting(500, 300, 260), fitting(500, 379, 300), fitting(500, 379, 400)]).toEqual([1, 0.8, 0.66, 1])
    expect(fitting(500, 0, 100)).toBe(1)
  })
  it('选项都短才两个一排', () => {
    expect(paired(['$\\int_{-2}^{1}[(2-x)-x^2]\\,dx$', '$\\int_{-2}^{1}[(2-x)+x^2]\\,dx$', '$\\int_{-2}^{1}[x^2-(2-x)]\\,dx$'])).toBe(true)
    expect(paired(['镜后，比蜡烛小', '镜后，比蜡烛大', '镜前，比蜡烛大', '不成像'])).toBe(true)
    expect(paired(['对', '不对'])).toBe(false)
    expect(paired(['短', '折向主光轴，穿过右侧焦点，然后继续往前走', '短'])).toBe(false)
  })
})

describe('划掉的那一样', () => {
  const lines = [{ tex: 'x=1', why: '照抄' }]
  const lesson = (id: string, steps: unknown[], more: object = {}): Segment => ({ id, kind: 'lesson', title: id, steps, ...more }) as unknown as Segment
  const wrong = { say: '有人这样写。', do: { type: 'derive', id: 'w', lines } }
  const cross = { say: '错在第一步。', do: { type: 'cross', target: 'w' } }
  const slipOf = (segments: Segment[]): unknown => foldBoard(orderBeats(segments, new Map([['s2', 's1:0']]), new Set(segments.map(({ id }) => id))), segments).flatMap(({ items }) => items).find((one) => one.crossed !== undefined)?.slip
  it('讲课时自己演示的错法，不算老师讲错', () => expect(slipOf([lesson('s1', [wrong, cross])])).toBe(false))
  it('更正里划掉的，是老师讲错了', () => expect(slipOf([lesson('s1', [wrong]), lesson('s2', [cross], { kind: 'answer', correction: true })])).toBe(true))
})

describe('写在图上和笔记里的字', () => {
  it('导师写的式子和程序写的排成一样，别的名字不动', () => {
    expect(['y=2-x', 'y = -x+1', 'f(x)=x^2-1', '成本线', '$y=2-x$', '需求 D', 'v=at'].map(ownName)).toEqual(['y = 2 − x', 'y = −x + 1', 'f(x) = x² − 1', '成本线', 'y = 2 − x', '需求 D', 'v = at'])
  })
  it('写给程序看的函数换成记号', () => {
    expect(['sqrt(x)', 'sqrt(x+1)-2', '2*abs(x)', 'exp(-x)', 'sqrt(x', 'sin(pi*x)'].map((fn) => fnName(fn))).toEqual(['y = √x', 'y = √(x + 1) − 2', 'y = 2|x|', 'y = e⁻ˣ', 'y = sqrt(x', 'y = sin(π·x)'])
  })
  it('题目里的分数按正常大小排，别处照旧', () => {
    const text = '$\\frac{22}{3}$ 和 $x^2$'
    const plain = renderToStaticMarkup(<Line text={text} />), roomy = renderToStaticMarkup(<Roomy><Line text={text} /></Roomy>)
    expect([plain.includes('displaystyle="true"'), roomy.split('displaystyle="true"').length]).toEqual([false, 2])
  })
  it('笔记里只有一个字母的，不单独摆一行', () => {
    const html = (tex: string): string => renderToStaticMarkup(<SheetView sheet={{ words: [{ word: '焦距', def: '焦点到光心的距离，用 $f$ 表示。', tex }], learned: [] } as never} />)
    expect(html('f')).not.toContain('dt2-wb-sheet-tex')
    expect(html('1/v=1/f-1/u')).toContain('dt2-wb-sheet-tex')
  })
})

describe('学习者自己打的式子', () => {
  it.each([
    ['左段 x^3-x，右段 x-x^3；各 1/4', '左段 $x^3-x$，右段 $x-x^3$；各 1/4'],
    ['R = sqrt(x)，V = pi∫(R - r)^2 dx，往下不会算了', '$R = \\sqrt{x}$，$V = \\pi \\int (R - r)^2 dx$，往下不会算了'],
    ['v=-10 cm，镜前同侧；2 倍', '$v=-10$ cm，镜前同侧；2 倍'],
    ['所以 S=[2/3 x^(3/2)-x^2/4]_0^4=4/3', '所以 $S=[2/3 x^{3/2}-x^2/4]_{0}^{4}=4/3$'],
    ['v=30km/h，t=2h', '$v=30$ km/h，$t=2$ h'],
    ['I1+I2=I3，U=6V', '$I_1+I_2=I_3$，$U=6$ V'],
  ])('整条排成公式：%s', (said, shown) => { expect(typed(said)).toBe(shown) })
  it('讲电路时打的 gm、vo、RC 是一个量，单位立着写',()=>{
    expect(typed('gm = 1.25 mA/25 mV = 50 mA/V\nRC=3k')).toContain('$g_m = 1.25\\ \\mathrm{mA}/25\\ \\mathrm{mV} = 50\\ \\mathrm{mA/V}$')
    expect(typed('IC=2 mA，VCE=VCC-IC*RC=12-2*3=6 V')).toBe('$I_C=2\\ \\mathrm{mA}$，$V_{CE}=V_{CC} - I_C·R_C=12-2×3=6\\ \\mathrm{V}$')
    expect(typed('vo = 0.4*19 = 7.6 V，虚短')).toBe('$v_o = 0.4×19 = 7.6\\ \\mathrm{V}$，虚短')
    expect(typed('2**3')).toBe('2**3')
    expect(typed('输出回路：vo = gm*vπ*RC，3 kΩ')).toBe('输出回路：$v_{o}$ = $g_{m}$·$v_{π}$·$R_{C}$，$3\\ \\mathrm{k\\Omega}$')
  })
  it.each(['我选 B，因为图上是正的', 'A4 纸、H2O 和 CO2', 'int main() { return 0; }', '用 $x^2$ 算的'])('不是式子的不动：%s', (said) => { expect(typed(said)).toBe(said) })
})
