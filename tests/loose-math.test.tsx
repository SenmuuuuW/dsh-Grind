import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Line } from '../src/client/ui/words.js'
import { findSnippet, parseInk, unitsOf } from '../src/model/lecture/ink.js'
import { named } from '../src/model/lecture/heal.js'
import { plainMath } from '../src/model/lecture/labels.js'
import { dollared } from '../src/model/lecture/loose.js'
import { linesOf, mended, sayProblem } from '../src/model/lecture/said.js'

describe('导师忘了写 $ 的式子', () => {
  it.each([
    ['升高 v_id/2', String.raw`升高 $v_{\mathrm{id}}$/2`],
    ['i_Rtail = v_E/R_tail = 0/10 kΩ = 0', String.raw`$i_{\mathrm{Rtail}}$ = $v_E$/$R_{\mathrm{tail}}$ = 0/10 kΩ = 0`],
    ['差模输入：r_e≈25 Ω，R_C=R_tail=10 kΩ', String.raw`差模输入：$r_e$≈25 Ω，$R_C$=$R_{\mathrm{tail}}$=10 kΩ`],
    ['x^2 + y_1^2', '$x^2$ + $y_1^2$'], ['10^-3 mol', '$10^{-3}$ mol'], ['V_{CC} 接这里', '$V_{CC}$ 接这里'], [String.raw`等于 \frac{1}{2}`, String.raw`等于 $\frac{1}{2}$`], [String.raw`相位 \theta_1`, String.raw`相位 $\theta_1$`],
  ])('%s', (written, shown) => { expect(dollared(written)).toBe(shown); expect(dollared(shown)).toBe(shown) })

  it.each(['snake_case', 'max_len = 3', '打开 a_b.py', 'f_x(1)', '`v_id`', '$v_{id}$', '```\nv_id\n```', '__init__', 'C:\\temp\\new', 'user_id', '5^', 'x_train_set'])('%s 不动', (text) => { expect(dollared(text)).toBe(text) })

  it.each(['01_whyparallelism', '22_dnn', '2023_final', '20231201_notes', '01_x', '2_SAT', 'CS149_2023', '《01_whyparallelism》《02_basicarch》《22_dnn》', '《L3_memory》', '《A1_solution》和《1_1》'])('文件名不是公式：%s', (text) => {
    expect(dollared(text)).toBe(text)
    expect(renderToStaticMarkup(<Line text={text} />).replace(/<[^>]+>/g, '')).toBe(text)
  })
  it.each([
    ['R_feedback', String.raw`$R_{\mathrm{feedback}}$`], ['P_transmit/P_receive', String.raw`$P_{\mathrm{transmit}}/P_{\mathrm{receive}}$`],
    ['x_iy_i', '$x_{i}y_{i}$'], ['a_ncosnxdx', '$a_{n}cosnxdx$'], ['1_A(x)', '$1_{A}(x)$'], ['1010_2', '$1010_2$'], ['《估计传染病的 R_0》', '《估计传染病的 $R_0$》'],
  ])('下标是一个词的整个放低，几个量相乘的不动：%s', (written, shown) => { expect(dollared(written)).toBe(shown) })
  it('写了 $、忘了花括号的，图上和念出来也是一整个词', () => {
    expect(['V_threshold = 0.7', 'x_new', 'x_iy_i', 'k_BT', 'a_ncosnxdx'].map(named)).toEqual([String.raw`V_{\mathrm{threshold}} = 0.7`, String.raw`x_{\mathrm{new}}`, 'x_iy_i', 'k_BT', 'a_ncosnxdx'])
    expect(plainMath('$V_threshold$')).toBe('V_(threshold)')
    expect(linesOf('我们看 R_feedback 有多大。')[0]!.aloud).toBe('我们看 R feedback 有多大。')
  })

  it('表格和卡片里不露下划线', () => {
    const html = renderToStaticMarkup(<Line text="升高 v_id/2" />)
    expect(html).toContain('dt2-math')
    expect(html.replace(/<annotation[\s\S]*?<\/annotation>/g, '').replace(/<[^>]+>/g, '')).not.toContain('_')
  })
  it('板书里照原话圈得到', () => {
    const units = unitsOf(parseInk('降低 v_id/2，R_tail 不变'))
    expect(units.filter(({ kind }) => kind === 'math')).toHaveLength(2)
    for (const snippet of ['v_id/2', 'R_tail 不变', '$v_{id}$']) expect(findSnippet(units, snippet)).not.toBeNull()
  })
  it('讲词尾的横线不念成负号', () => {
    expect(linesOf('词尾 -ar 换成 -o，再念一遍。')[0]!.aloud).not.toContain('负')
    expect(linesOf('两边都乘 -x，再移项。')[0]!.aloud).toContain('负 x')
  })
  it.each([
    ['感抗，X_L=2πfL，单位是欧姆', '感抗，$X_{L}=2πfL$，单位是欧姆'], ['写成 $X_L$=2πfL', '写成 $X_{L}=2πfL$'], [String.raw`X\_L=2πfL`, '$X_{L}=2πfL$'], ['X＿L=2πfL', '$X_{L}=2πfL$'],
    ['X_C=1/(2πfC)', '$X_{C}=1/(2πfC)$'], ['U_L=IX_L', '$U_{L}=IX_{L}$'], ['v_t = v_0 + at', '$v_{t} = v_{0} + at$'], ['E_k=½mv²', String.raw`$E_{k}=\frac{1}{2}mv²$`],
    ['F_max=μF_N', String.raw`$F_{\mathrm{max}}=μF_{N}$`], ['F=kq_1q_2/r²', '$F=kq_{1}q_{2}/r²$'], ['P_1V_1=nRT_1', '$P_{1}V_{1}=nRT_{1}$'], ['mgh_1=mv_1^2/2', '$mgh_{1}=mv_{1}^{2}/2$'], ['p=mv_0', '$p=mv_{0}$'], ['G=m_1g', '$G=m_{1}g$'],
    ['y*=Axe^x', '$y*=Axe^{x}$'], ['e^(At)=I+At+(At)^2/2', '$e^{At}=I+At+(At)^{2}/2$'], ["y″-3y′+2y=e^x", "$y''-3y'+2y=e^{x}$"],
  ])('一条式子整条排，不只排前半截：%s', (written, shown) => { expect(dollared(written)).toBe(shown); expect(dollared(shown)).toBe(shown) })
  it.each([
    ['v_0=5 m/s', '$v_0$=5 m/s'], ['v_0=-5m/s', '$v_0$=-5m/s'], ['T_1=300 K', '$T_1$=300 K'], ['v_0=5×10^3 m/s', '$v_0$=5×$10^3$ m/s'], ['If v_0=3 then x_1=2', 'If $v_0$=3 then $x_1$=2'],
    ['id_1=5', 'id_1=5'], ['MAX_N=100', 'MAX_N=100'], ['x_train_set = y', 'x_train_set = y'], ['`X_L=2πfL`', '`X_L=2πfL`'],
  ])('带单位的、英文句子、代码不整条排：%s', (written, shown) => { expect(dollared(written)).toBe(shown) })
  it('坐标轴上的感抗、容抗，下标放低；衣服的 XL 码不动', () => {
    expect(['感抗 XL（Ω）', '容抗 XC（Ω）', '衣服买 XL 码'].map(plainMath)).toEqual(['感抗 X_(L)（Ω）', '容抗 X_(C)（Ω）', '衣服买 XL 码'])
  })
  it('整条的式子，字幕不拆开，念的时候没有下划线', () => {
    const [line] = linesOf('末速度满足 v_t^2-v_0^2=2as，记住。')
    expect(line).toEqual({ text: '末速度满足 $v_{t}^{2}-v_{0}^{2}=2as$，记住。', aloud: '末速度满足 v t 的平方减 v 0 的平方等于二 a s，记住。' })
    expect(['所以 v_t=v_0+at。', '功率 P=UI_m。', '动量 p=mv_0。', '感抗 X_L=2πfL。', '方程 y″+y=0。'].map((say) => linesOf(say)[0]!.aloud)).toEqual(['所以 v t 等于 v 0 加 a t。', '功率 P 等于 U I m。', '动量 p 等于 m v 0。', '感抗 X L 等于 2 派 f L。', '方程 y 撇撇加 y 等于 0。'])
  })
  it('阶乘的感叹号不把一句话切开', () => {
    expect(linesOf('展开是 e^x=1+x+x^2/2!+x^3/3!+⋯，越往后越小。').map(({ aloud }) => aloud)).toEqual(['展开是 e 的 x 次方等于 1 加 x 加 x 的平方除以 2 的阶乘加 x 的立方除以 3 的阶乘加等等，越往后越小。'])
    expect(linesOf('真的吗!那我们继续往下讲。')).toHaveLength(2)
  })
  it('配音也念得出来', () => { expect(linesOf('所以 i_E = v_E/R_tail。')[0]!.aloud).toBe('所以 i E 等于 v E 除以 R tail。') })
})

describe('LaTeX 的各种写法都认', () => {
  it.each([
    [String.raw`动能 \(E = \frac{1}{2}mv^2\) 是标量`, String.raw`动能 $E = \frac{1}{2}mv^2$ 是标量`],
    [String.raw`所以 \[a^2+b^2=c^2\] 成立`, '所以 $a^2+b^2=c^2$ 成立'],
    [String.raw`\[\int_0^1 x\,dx\]`, String.raw`$$\int_0^1 x\,dx$$`],
    [String.raw`动能是 E = \frac{1}{2}mv^2，是标量`, String.raw`动能是 $E = \frac{1}{2}mv^2$，是标量`],
    [String.raw`\frac{\sqrt{x+1}}{2}`, String.raw`$\frac{\sqrt{x+1}}{2}$`],
    [String.raw`\lim_{x \to 0} \frac{\sin x}{x} = 1`, String.raw`$\lim_{x \to 0} \frac{\sin x}{x} = 1$`],
    [String.raw`速度 v = 5\ \text{m/s}。`, String.raw`速度 $v = 5\ \text{m/s}$。`],
    [String.raw`The angle \theta is small`, String.raw`The angle $\theta$ is small`],
    ['矩阵 \\begin{pmatrix}1 & 0\\\\\n0 & 1\\end{pmatrix}', String.raw`矩阵 $\begin{pmatrix}1 & 0\\ 0 & 1\end{pmatrix}$`],
    [String.raw`**重点** \Delta x \ne 0`, String.raw`**重点** $\Delta x \ne 0$`],
  ])('%s', (written, shown) => { expect(dollared(written)).toBe(shown); expect(dollared(shown)).toBe(shown) })
  it.each([
    [String.raw`幂的运算规则：((a^m)^n=a^{m\times n}\)`, String.raw`幂的运算规则：$(a^m)^n=a^{m\times n}$`],
    [String.raw`幂的运算规则：\((a^m)^n=a^{m\times n})`, String.raw`幂的运算规则：$(a^m)^n=a^{m\times n}$`],
    [String.raw`规则：(a^m)^n=a^{m\times n}\)，记住`, String.raw`规则：$(a^m)^n=a^{m\times n}$，记住`],
    [String.raw`规则：\((a^m)^n=a^{m\times n}`, String.raw`规则：$(a^m)^n=a^{m\times n}$`],
    [String.raw`规则：[\frac{1}{2}\]`, String.raw`规则：$\frac{1}{2}$`],
    [String.raw`The rule ((a^m)^n=a^{m\times n}\) holds`, String.raw`The rule $(a^m)^n=a^{m\times n}$ holds`],
    [String.raw`规则：((a^m)^n=a^{mn}\)`, String.raw`规则：$(a^{m})^{n}=a^{mn}$`],
  ])('两头的括号有一头少了反斜杠：%s', (written, shown) => { expect(dollared(written)).toBe(shown); expect(renderToStaticMarkup(<Line text={written} />)).not.toContain('katex-error') })
  it.each([String.raw`正则里 \( 是左括号`, String.raw`用 \(abc) 来匹配`, String.raw`\( 和 \frac{1}{2} \(`])('落单的括号不像公式的，不排成红字：%s', (text) => { expect(renderToStaticMarkup(<Line text={text} />)).not.toContain('katex-error') })
  it.each([String.raw`正则 \d+\w`, String.raw`C:\temp\data`, 'LaTeX 写作 `\\frac{1}{2}`', '```\n\\(x\\)\n```'])('不是公式的不动：%s', (text) => { expect(dollared(text)).toBe(text) })
  it('标题、列表开头的记号留在外面', () => {
    expect(parseInk('# \\frac{1}{2}\n- \\alpha + 1\n1. \\beta = 2').map(({ kind, units }) => `${kind}:${units.map((unit) => unit.kind).join()}`)).toEqual(['heading:math', 'bullet:math', 'number:math'])
  })
  it('板书里单独一行的排成一整行', () => {
    expect(parseInk('先看\n\\[\nE = mc^2\n\\]\n再看').map(({ kind }) => kind)).toEqual(['text', 'math', 'text'])
  })
  it('导师说的话里写了，不用退回重写', () => {
    const say = mended(String.raw`动能 \(\frac{1}{2}mv^2\) 是标量。`)
    expect(sayProblem(say, () => null)).toBeNull()
    expect(linesOf(say)[0]!.aloud).toContain('2 分之 1')
  })
})
