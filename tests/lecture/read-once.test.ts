import { describe, expect, it } from 'vitest'

import { captionOf, tracksOf } from '../../src/client/lecture/views/plot-dot.js'
import { endName, titlesOne } from '../../src/client/lecture/views/plot-names.js'
import { written } from '../../src/model/lecture/bits.js'
import { named } from '../../src/model/lecture/heal.js'
import { plainMath } from '../../src/model/lecture/labels.js'
import { unechoed } from '../../src/model/lecture/echo.js'
import { layoutPlot } from '../../src/model/lecture/layout.js'
import { dollared, dollaredIn } from '../../src/model/lecture/loose.js'
import { namesOnFigure } from '../../src/model/lecture/quantity-names.js'
import { shownOf } from '../../src/model/lecture/said.js'
import type { PlotAction, PointAction, Step } from '../../src/model/lecture/types.js'

describe('同一个数、同一个记号只写一遍', () => {
  const action = { type: 'plot', id: 'v', fn: '10*x/(1+x)', xMin: 0, xMax: 40 } as PlotAction
  const plot = layoutPlot(action, 600)
  const caption = (x: number, label?: string, held = false): string => {
    const point = { type: 'point', target: 'v', x, ...(label ? { label } : {}) } as PointAction
    const [track] = tracksOf([{ action: point, beat: 0 }] as unknown as Parameters<typeof tracksOf>[0])
    return captionOf(plot, track!, { x, y: plot.fn(x) }, held)
  }
  it('点的标签已经说了两个数，后面不再跟坐标；没说全的才跟，小数只写看得出的几位', () => {
    expect(caption(20, '20 → 9.5')).toBe('20 → 9.5')
    expect(caption(20, '第三组')).toBe('第三组  (20, 9.52)')
    expect(caption(20)).toBe('(20, 9.52)')
    expect(caption(20, '20 → 9.4')).toContain('(20, 9.52)')
    expect(caption(20, '20 → 9.5', true)).toBe('(20, 9.52)')
  })
  it('定义里写了「记作 Vmax」，公式就写进这句话里', () => {
    expect(written({ def: '初速率趋近的上限，记作 Vmax。', tex: 'V_{\\max}' })).toEqual({ def: '初速率趋近的上限，记作 $V_{\\max}$。' })
    expect(written({ def: '测得的反应速率，记作 v。', tex: 'v' })).toEqual({ def: '测得的反应速率，记作 $v$。' })
    expect(written({ def: '米氏方程中的常数 Km，数值等于初速率达到一半时的底物浓度。', tex: 'K_m' })).toEqual({ def: '米氏方程中的常数 $K_m$，数值等于初速率达到一半时的底物浓度。' })
    expect(written({ def: '常数 $K_m$，单位与浓度相同。', tex: 'K_{m}' })).toEqual({ def: '常数 $K_m$，单位与浓度相同。' })
    expect(written({ def: '电流通过电阻时的电压降。', tex: 'U=IR' }).tex).toBe('U=IR')
    expect(written({ def: '对角线元素之和，记作 tr(A)。', tex: '\\operatorname{tr}(A)=\\sum a_{ii}' }).tex).toBe('\\operatorname{tr}(A)=\\sum a_{ii}')
    expect(written({ def: '初速率趋近的上限。', tex: 'V_{\\max}' }).tex).toBe('V_{\\max}')
  })
  it('定义末尾平着写的那条式子，和底下排好的分式是同一条，只留排好的', () => {
    const one = { def: '描述初速率与底物浓度关系的方程：v = Vmax[S]/(Km+[S])。', tex: 'v=\\frac{V_{\\max}[S]}{K_m+[S]}' }
    expect(written(one)).toEqual({ def: '描述初速率与底物浓度关系的方程。', tex: one.tex })
  })
  it('Vmax、Km、VBE 在话里也放低下标，和公式里一个样子；公里、代码、别的词不动', () => {
    expect(dollared('把 10.8 当成 Vmax')).toBe('把 10.8 当成 $V_{\\mathrm{max}}$')
    expect(dollared('代入 Vmax、Km 与 [S]')).toBe('代入 $V_{\\mathrm{max}}$、$K_m$ 与 [S]')
    expect(dollared('上限升到 2Vmax')).toBe('上限升到 2$V_{\\mathrm{max}}$')
    expect(dollared('VBE 约 0.7 V')).toBe('$V_{\\mathrm{BE}}$ 约 0.7 V')
    for (const text of ['跑了 10 Km', '跑了 10Km', '`Vmax = 3`', '已经写成 $V_{\\max}$ 了', 'Vine 和 Kmy', 'Vin.ts', '-Vin']) expect(dollared(text)).toBe(text)
    expect(plainMath('无抑制剂：Vmax = 10，Km = 4')).toBe('无抑制剂：V_(max) = 10，K_(m) = 4')
  })
  it('讲电路时 VB、IC、RE、R1 也是量名；RC 电路、IC 芯片、维生素 C 不是', () => {
    expect(plainMath('三极管的 IC≈0.80 mA，VB≈1.51 V')).toBe('三极管的 I_(C)≈0.80 mA，V_(B)≈1.51 V')
    expect(plainMath('集电极到发射极是受控电流源 gm*ube，uo=-ic*RC，Au=-gm*(RC//RL)')).toBe('集电极到发射极是受控电流源 g_(m)·u_(be)，u_(o)=-i_(c)·R_(C)，A_(u)=-g_(m)·(R_(C)//R_(L))')
    expect(dollared('由输入回路求 ube，基极到发射极是 rbe')).toBe('由输入回路求 $u_{\\mathrm{be}}$，基极到发射极是 $r_{\\mathrm{be}}$')
    expect(plainMath('算出空载中频 Av=vo/vi、输入电阻 Rin')).toBe('算出空载中频 A_(v)=v_(o)/vᵢ、输入电阻 Rᵢₙ')
    expect(named('R_{in}=R1\\parallel R2\\parallel r_\\pi')).toBe('R_{\\mathrm{in}}=R_1\\parallel R_2\\parallel r_\\pi')
    for (const same of ['S_{ABC}', 'a_{ij}', '\\text{R1 接地}', '2x2', 'C_5^2', 'V_{\\mathrm{CC}}']) expect(named(same)).toBe(same)
    expect(plainMath('导通：D1、D4（阳极电位高）')).toBe('导通：D₁、D₄（阳极电位高）')
    expect(dollared('输入差 v_+ − v_-')).toBe('输入差 $v_+$ − $v_-$')
    expect(dollared('虚短：v+ 和 v- 几乎相等')).toBe('虚短：$v_+$ 和 $v_-$ 几乎相等')
    expect(dollared('代入本电路的 Rf 与 Rg')).toBe('代入本电路的 $R_f$ 与 $R_g$')
    expect(dollared('IC 是集成电路，RC 电路')).toBe('IC 是集成电路，RC 电路')
    expect(dollared('（U- = U+）')).toBe('（$U_-$ = $U_+$）')
    expect(dollared('反馈分压：反相端取 Rg 上的电压')).toBe('反馈分压：反相端取 $R_g$ 上的电压')
    expect(dollared('C++、A- 型血、Na+ 和 V+ 细胞、file_-1.txt')).toBe('C++、A- 型血、Na+ 和 V+ 细胞、file_-1.txt')
    expect(plainMath('维生素 D3 和 Q1 财报')).toBe('维生素 D3 和 Q1 财报')
    expect(shownOf('得 $3.00$ kΩ，约 $5$ MΩ。')).toBe('得 $3.00$ kΩ，约 $5$ MΩ。')
    expect(shownOf('输入侧接 rπ，受 vπ 控制；C1、C2、CE 看成短路，接到交流地')).toBe('输入侧接 $r_{π}$，受 $v_{π}$ 控制；$C_{1}$、$C_{2}$、$C_{E}$ 看成短路，接到交流地')
    expect(dollaredIn('RE', '元件 数值 RE 1 kΩ')).toBe('$R_E$')
    expect(dollaredIn('R1', '元件 数值 R1 47 kΩ')).toBe('$R_1$')
    for (const text of ['三极管后面接 RC 电路', '从 RC 复阻抗学到三极管', '用 IC 芯片代替晶体管', 'VC 能抗氧化', '把 R1 存进内存', '三极管的封装是 TO-92-R1', 'Au 是金的元素符号', '3VC']) expect(dollared(text)).toBe(text)
    expect(namesOnFigure('VE = IE RE', true)).toBe('V_(E) = I_(E) R_(E)')
    expect(namesOnFigure('τ = RC', false)).toBe('τ = RC')
  })
  it('板上三问和题卡里的三问换了个写法，也是同一道题，只留题卡', () => {
    const steps = [
      { say: '轮到你了。', do: { type: 'write', id: 'task', text: '**同一份新样品，三问**\n1. 由五组数据估出 $V_{\\max}$ 与 $K_m$，并代回核对。\n2. 只把酶总量变为 $1.5$ 倍：$V_{\\max}$、$K_m$、整条曲线各怎样变？\n3. 竞争性抑制使表观 $K_m$ 从 $2$ 变 $6$，$V_{\\max}$ 不变：\n　　$[S]=2$ 时速率变成原来的几分之几？' } },
      { say: '写出来。', do: { type: 'ask', question: '请完成这份新样品的三问：①由五组数据估出 Vmax 与 Km，并代回核对；②只把酶总量变为 1.5 倍时，Vmax、Km 与整条曲线怎样变；③表观 Km 从 2 变 6、Vmax 不变，[S]=2 时速率变成原来的几分之几？写出算式和理由。' } },
    ] as unknown as Step[]
    expect(unechoed(steps)[0]!.do).toBeUndefined()
  })
  it('名字说的只是一条线，就写在那条线旁边；说整张图的不动', () => {
    for (const one of ['酶量 1 份：Vmax = 10，Km = 4', '无抑制剂', '原来的需求']) expect(titlesOne(one)).toBe(true)
    for (const whole of ['加抑制剂前后', 'y=x² 与 y=x 围成的图形', '两种酶的对比', '米氏曲线的变化']) expect(titlesOne(whole)).toBe(false)
  })
  it('两条线挨着时，名字贴着自己那条，不隔着别人', () => {
    const plot = layoutPlot({ type: 'plot', id: 'v', fn: '10*x/(4+x)', xMin: 0, xMax: 64 } as PlotAction, 600, ['10*x/(8+x)'])
    const lower = plot.extra[0]!.points, end = lower.findLast((point) => point !== null)!
    const name = endName(plot, lower, '加入竞争性抑制剂后：Vmax 仍为 10')!
    expect(name.area.top).toBeGreaterThan(end.y)
  })
  it('图号、页码、日期里的短横不是减号；真在算的还是算式', () => {
    for (const text of ['你圈出的图 5-1 会抬高', '第 2-3 页讲过', '每天 2-3 小时', '2026-12-31 那天', '用式 (3-1) 算']) expect(shownOf(text)).toBe(text)
    expect(shownOf('算 5-1 等于 4')).toBe('算 $5 - 1 = 4$')
    expect(shownOf('把 x=3-1 代入')).toBe('把 $x = 3 - 1$ 代入')
  })
})
