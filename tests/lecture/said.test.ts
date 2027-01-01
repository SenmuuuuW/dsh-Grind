/** 字幕写记号，配音念成话。例句都是真导师说过的，或者照着它们写的。 */
import katex from 'katex'
import { describe, expect, it } from 'vitest'

import { struck } from '../../src/model/text.js'
import { bothNames, tex } from '../../src/client/ui/tex.js'
import { cueOf } from '../../src/client/lecture/playing.js'
import { readTex } from '../../src/model/lecture/aloud.js'
import { aloudOf, linesOf, mended, plainSay, sayProblem, shownOf } from '../../src/model/lecture/said.js'
import { numberOf } from '../../src/model/lecture/symbols.js'
import { checkTex } from '../../src/host/lecture/tools.js'

describe('以前的课：字幕把汉字式子换成记号，配音照念原话', () => {
  const pairs: readonly (readonly [string, string])[] = [
    ['你来判断：如果 u 等于一逗号零，v 等于负二逗号零，它们的所有线性组合能铺出什么？', '你来判断：如果 $u = (1, 0)$，$v = (-2, 0)$，它们的所有线性组合能铺出什么？'],
    ['具体算一算：两份 u 是四逗号二，负一份 v 是正一逗号负三，对应坐标相加，得到五逗号负一。', '具体算一算：两份 $u$ 是 $(4, 2)$，$-1$ 份 $v$ 是 $(1, -3)$，对应坐标相加，得到 $(5, -1)$。'],
    ['u 乘负一等于负二逗号负一。', '$u \\times (-1) = (-2, -1)$。'],
    ['横向是二加负一等于一，纵向是一加三等于四。', '横向是 $2 + (-1) = 1$，纵向是 $1 + 3 = 4$。'],
    ['所以二 u 减 v 只是其中一种。', '所以 $2u - v$ 只是其中一种。'],
    ['曲线 s 等于 t 的平方在 t 等于 1 处的切线斜率正好是 2', '曲线 $s = t^{2}$ 在 $t = 1$ 处的切线斜率正好是 2'],
    ['它的斜率就是 delta y 除以 delta x。', '它的斜率就是 $\\Delta y / \\Delta x$。'],
    ['x 的 n 次方求导', '$x^{n}$ 求导'],
    ['意思是 x 等于 a 方括号 5。', '意思是 $x = a[5]$。'],
    ['氧是三点四四，氢是二点二', '氧是 3.44，氢是 2.2'],
    ['根号二约等于一点四。', '$\\sqrt{2} \\approx 1.4$。'],
    ['x 从负二走到四，你觉得它会怎么变？', '$x$ 从 $-2$ 走到 4，你觉得它会怎么变？'],
    ['x 的平方减去两倍的 x，再加二。', '$x^{2} - 2x$，再加 2。'],
    ['把里面的四十二沿着总线送回来，一共一百个，转了三百六十度。', '把里面的四十二沿着总线送回来，一共 100 个，转了 360 度。'],
    ['现在手里就有四十二了。', '现在手里就有 42 了。'],
    ['任一 x 都成立，x_1 和 x_2 是两个根。', '任一 $x$ 都成立，$x_1$ 和 $x_2$ 是两个根。'],
    ['往回走负 1 格，再走正 2 格。', '往回走 $-1$ 格，再走 $+2$ 格。'],
    ['二分之一乘 x 的平方', '$1/2 \\times x^{2}$'],
    ['两倍 u 加三倍 v', '$2u + 3v$'],
    ['当 n 大于等于 3 时，x 的负一次方很小。', '当 $n \\ge 3$ 时，$x^{-1}$ 很小。'],
    ['x 乘 y 等于 12，所以 y 等于 12 除以 x。', '$x \\times y = 12$，所以 $y = 12 / x$。'],
    ['函数f(x)等于x的平方', '函数 $f(x) = x^{2}$'],
    ['大约百分之二十五的人', '大约 $25\\%$ 的人'],
  ]
  it.each(pairs)('%s', (said, shown) => {
    expect(shownOf(said)).toBe(shown)
    for (const [, tex] of shown.matchAll(/\$([^$]+)\$/g)) expect(checkTex(tex!)).toBeNull()
    expect(linesOf(said).map(({ aloud }) => aloud).join('')).toBe(said.replaceAll('逗号', '，').replace(/x_(\d)/g, 'x $1').replace(/ ?delta /g, '德尔塔 ').replace(/(?<=大于等于 \d) 时/, ' 的时候'))
    // 换过的再换一遍，还是它
    expect(shownOf(shown)).toBe(shown)
  })

  it.each([
    '我们先看第一段，一共三个角。', '一点一点往前挪，这一点很关键。', '下午三点二十五分开始。', '两个 H 端最多给出两条氢键。', '统一一下说法，每一步都一样。',
    '三角形的两条边相等。', '把五号格子的数取出来。', '十分简单，千万别忘。', '一加手机卖得不错。', 'CPU 和 RAM 之间有一条总线。', '这间房有 3 平方米。', '一方面快，一方面省。',
    '二十世纪九十年代的事。', '从头到尾看一遍，十分清楚。', '从一到三楼要走很久。', '二十多个人，几十条线。', '第二十五页。',
    // 英文、单位、代码、成语
    '比如 I have a cat 这句话。', "it's a 开头的，不是 x-ray。", '这是 3D 图，不是 2D。', '4K 屏比 1080p 清楚。', '如果 x == 5 就停，x += 1 再来。', '真正一步步走来。', '反正一样。', '改正一处错。', '负一定责任。', '正三角形，正五边形。', '任一方向都行。', 'e-mail 和 T-shirt。', '第 2.0 版，v2.0 也行。', 'beta 版先试用。', 'alpha 通道管透明。', 'A4 纸，mp3 文件。', 'H2O 和 CO2。', '例如 e.g. 这样。', '三个和尚没水喝。', '一百多人，两三个。', '他加了三勺糖，减了一半盐。', '五除二就做完了。', '一分为二地看。', '五号格子，七号楼。', '一是快，二是省，三是稳。', '第一步等于没走。', '答案不等于答对。', '差一点就到了。', '零度以下会结冰。', '三点钟方向。', '光速约每秒三十万公里。', '大于零的数叫正数。', '一共二十四节气。', '用 for i in range 来写。',
    // 平方管到哪，听不出来：原样留着
    '根号下 x 加 1。',
    '变成 t 加 delta t 的平方。', '导数是 3x 的平方。', '用 `x = a[5]` 取出来。',
  ])('不是式子、或者说不准的，一个字都不动：%s', (said) => { expect(shownOf(said)).toBe(said); expect(aloudOf(said)).toBe(said.replaceAll('`', '').replace(' delta ', '德尔塔 ')) })

  it('汉字数字', () => {
    expect(['零', '十', '十二', '二十', '二十五', '一百零四', '三千二百', '三点一四', '负一', '二三十', '点五'].map(numberOf)).toEqual(['0', '10', '12', '20', '25', '104', '3200', '3.14', undefined, undefined, undefined])
  })
})

describe('现在的课：导师写公式，程序念成话', () => {
  it.each([
    ['u = (1, 0)', 'u 等于 1，0', 'u equals 1, 0'],
    ['2u - v = (5, -1)', '二 u 减 v 等于 5，负 1', '2 u minus v equals 5, negative 1'],
    ['2 + (-1) = 1', '2 加负 1 等于 1', '2 plus negative 1 equals 1'],
    ['x^2 + x^{3} + x^n', 'x 的平方加 x 的立方加 x 的 n 次方', 'x squared plus x cubed plus x to the power of n'],
    ['(t + \\Delta t)^2 - t^2', 't 加 delta t，整体的平方，减 t 的平方', 't plus delta t, all squared, minus t squared'],
    ['\\frac{\\Delta y}{\\Delta x}', 'delta y 除以 delta x', 'delta y over delta x'],
    ['\\frac{1}{2}', '2 分之 1', '1 over 2'],
    ['\\frac{x^2 - 1}{x - 1}', '分子是 x 的平方减 1，分母是 x 减 1', 'x squared minus 1, all over x minus 1'],
    ['\\sqrt{x^2 + y^2} \\ge 0', '根号下 x 的平方加 y 的平方大于等于 0', 'the square root of x squared plus y squared is at least 0'],
    ["f'(x) = 2x", 'f 撇 x 等于二 x', 'f prime of x equals 2 x'],
    ['\\lim_{x \\to 0} \\frac{\\sin x}{x} = 1', '当 x 趋近于 0 时，sine x 除以 x 的极限等于 1', 'the limit as x approaches 0 of sine x over x equals 1'],
    ['\\int_0^2 t \\, dt = 2', '从 0 到 2 积分，t d t 等于 2', 'the integral from 0 to 2 of t d t equals 2'],
    ['\\begin{pmatrix} 1 & 2 \\\\ 3 & 4 \\end{pmatrix}', '第 1 行 1、2，第 2 行 3、4', 'row 1: 1, 2; row 2: 3, 4'],
    ['104.5^\\circ', '104.5 度', '104.5 degrees'],
    ['x \\in [0, 1]', 'x 属于 0 到 1 的闭区间', 'x in the closed interval from 0 to 1'],
  ])('%s', (tex, zh, en) => {
    expect(checkTex(tex)).toBeNull()
    expect([readTex(tex, true), readTex(tex, false)]).toEqual([zh, en])
  })

  it('不认得的、没写完的也不报错，反斜杠和花括号不念出来', () => {
    for (const tex of ['\\foo{x}', '\\frac{1}', 'x^', '(1, 2', '1)', '\\begin{pmatrix} 1', '\\left( x \\right.', '{{x}', '\\sqrt', '', '\\\\', '\\text{若 } x > 0', '\\overset{a}{b}']) expect(readTex(tex, true)).not.toMatch(/[\\{}$]/)
  })

  it('整句：字幕原样，配音没有记号，公式里的点和逗号不断句', () => {
    expect(linesOf('如果 $u = (1.5, 0)$，那 $2u$ 是 $(3, 0)$。方向没变！')).toEqual([
      { text: '如果 $u = (1.5, 0)$，那 $2u$ 是 $(3, 0)$。', aloud: '如果 u 等于 1.5，0，那二 u 是 3，0。' }, { text: '方向没变！', aloud: '方向没变！' },
    ])
    expect(linesOf('If $x^2 = 4$, then $x$ is 2 or $-2$. Check it.')[0]).toEqual({ text: 'If $x^2 = 4$, then $x$ is 2 or $-2$.', aloud: 'If x squared equals 4, then x is 2 or negative 2.' })
  })
  it('忘了写 $ 的也照样排好', () => { expect(linesOf('这时 x = 2，y ≥ 3。')).toEqual([{ text: '这时 $x = 2$，$y \\ge 3$。', aloud: '这时 x 等于 2，y 大于等于 3。' }]) })
  it('钱不是公式', () => { expect(linesOf('A coffee is $5 and a cake is $10.')).toEqual([{ text: 'A coffee is $5 and a cake is $10.', aloud: 'A coffee is $5 and a cake is $10.' }]) })
})

describe('标点只停顿，不念出来', () => {
  it.each([
    ['这叫“导数”（也叫变化率）——很常用。', '这叫导数，也叫变化率，很常用。'],
    ['《几何原本》里写着「点没有大小」……你信吗？', '几何原本里写着点没有大小，你信吗？'],
    ['先看 $2(x + 1)$。', '先看二，乘 x 加 1。'],
    ['算 $(x + 1)(x - 1)$。', '算 x 加 1，乘 x 减 1。'],
    ['取 $a[5]$。', '取 a 5。'],
    ['向量 $\\begin{pmatrix} 1 \\\\ 0 \\end{pmatrix}$ 朝右。', '向量 1，0 朝右。'],
    ['The "slope" (rise over run) — remember it.', 'The slope, rise over run, remember it.'],
    ['It costs 1,000 dollars.', 'It costs 1,000 dollars.'],
    ['伞，逗号，别忘了。', '伞，逗号，别忘了。'],
    ['……', '……'],
  ])('%s', (said, aloud) => { expect(aloudOf(said)).toBe(aloud) })
})

describe('斜线和表情不交给语音去猜', () => {
  it.each([
    // 有人听到「三拾二」：斜线原样交了出去
    ['斜率是 3/2。', '斜率是 3/2。', '斜率是 2 分之 3。'],
    ['所以 k = 3/2，再代进去。', '所以 $k = 3/2$，再代进去。', '所以 k 等于 2 分之 3，再代进去。'],
    ['所以 k = -3/2。', '所以 $k = -3/2$。', '所以 k 等于负 2 分之 3。'],
    ['答案是 -3/2。', '答案是 -3/2。', '答案是负 2 分之 3。'],
    ['1/2 + 1/3 等于多少？', '$1/2 + 1/3$ 等于多少？', '2 分之 1 加 3 分之 1 等于多少？'],
    ['先算 $3/2 + 1$。', '先算 $3/2 + 1$。', '先算 2 分之 3 加 1。'],
    ['先算 $2(3/2)$，再算 $(3/2)^2$。', '先算 $2(3/2)$，再算 $(3/2)^2$。', '先算 2，乘 2 分之 3，再算 2 分之 3，整体的平方。'],
    ['这是 $x^{3/2}$，不是 $x^3/2$。', '这是 $x^{3/2}$，不是 $x^3/2$。', '这是 x 的 2 分之 3 次方，不是 x 的立方除以 2。'],
    ['斜率是 3/2 x 前面的数。', '斜率是 3/2 x 前面的数。', '斜率是 2 分之 3 x 前面的数。'],
    ['a/b 是多少？电流是 V/R。', 'a/b 是多少？电流是 V/R。', 'a 除以 b 是多少？电流是 V 除以 R。'],
    ['斜率是 Δy/Δx。', '斜率是 Δy/Δx。', '斜率是德尔塔 y 除以德尔塔 x。'],
    ['车速是 60 km/h，也就是 16.7 m/s。', '车速是 60 km/h，也就是 16.7 m/s。', '车速是 60 千米每小时，也就是 16.7 米每秒。'],
    ['苹果 5 元/斤，常数是 8.31 J/K。', '苹果 5 元/斤，常数是 8.31 J/K。', '苹果 5 元每斤，常数是 8.31 焦每开尔文。'],
    ['和/或都行，看第 3/5 题。', '和/或都行，看第 3/5 题。', '和，或都行，看第 3，5 题。'],
    ['TCP/IP 协议、I/O 和 A/B 测试。', 'TCP/IP 协议、I/O 和 A/B 测试。', 'TCP IP 协议、I O 和 A B 测试。'],
    ['2026/12/28 考试。', '2026/12/28 考试。', '2026 年 12 月 28 日考试。'],
    ['这一步容易错😕，再看一遍。', '这一步容易错😕，再看一遍。', '这一步容易错，再看一遍。'],
    ['⚠️ 注意，1️⃣ 先看这里。', '⚠️ 注意，1️⃣ 先看这里。', '注意，1 先看这里。'],
    ['算 3 ➕ 2，©、♀ 照旧。', '算 3 ➕ 2，©、♀ 照旧。', '算 3 ➕ 2，©、♀ 照旧。'],
  ])('%s', (said, text, aloud) => {
    const lines = linesOf(said)
    expect([lines.map((line) => line.text).join(''), lines.map((line) => line.aloud).join('')]).toEqual([text, aloud])
  })
  it('英文里的分数照旧，表情一样不念', () => { expect(aloudOf('The slope is 3/2. 🤔')).toBe('The slope is 3/2.') })
  it('单独一个表情不算一句：光念它有的声音不出声，会被当成坏了', () => {
    expect(linesOf('太棒了！👍🏻')).toEqual([{ text: '太棒了！👍🏻', aloud: '太棒了！' }])
    expect(linesOf('是不是有点绕？（⊙﹏⊙）')).toEqual([{ text: '是不是有点绕？（⊙﹏⊙）', aloud: '是不是有点绕？' }])
    expect(linesOf('🤔')).toEqual([])
  })
})

describe('拆成两截的不等号', () => {
  it('斜杠在「=」前面还是后面，都拼成一个字，不盖到前一个字上', () => {
    for (const broken of ['都有 gNg⁻¹\u0338=N，即', '都有 gNg⁻¹\u0338 =N，即', '都有 gNg⁻¹=\u0338N，即']) {
      expect(linesOf(broken).map(({ text }) => text).join('')).toBe('都有 gNg⁻¹≠N，即')
      expect(linesOf(broken).map(({ aloud }) => aloud).join('')).not.toContain('\u0338')
    }
    expect(struck('x \u0338∈ A，B ⊂\u0338 C')).toBe('x ∉ A，B ⊄ C')
  })
  it('本来就是等号的，一个字都不动', () => {
    for (const fine of ['都有 gNg⁻¹=N，即', '都有 $gNg^{-1}=N$，即', 'a ≠ b', 'x̄ = 2']) expect(struck(fine)).toBe(fine)
    expect(linesOf('都有 $gNg^{-1}=N$，即')[0]).toEqual({ text: '都有 $gNg^{-1}=N$，即', aloud: '都有 g N g 的负 1 次方等于 N，即' })
  })
  it.each([['a \\not= b', 'a 不等于 b', 'a is not equal to b'], ['x \\not\\in A', 'x 不属于 A', 'x not in A'], ['H \\not\\subset G', 'H 不包含于 G', 'H not inside G'], ['a \\not< b', 'a 不小于 b', 'a is not less than b']])('%s 不能少念「不」', (formula, zh, en) => {
    expect(readTex(formula, true)).toBe(zh)
    expect(readTex(formula, false)).toBe(en)
  })
})

describe('检查和补救', () => {
  it('公式写对了就过，写坏了说清哪一条', () => {
    expect(sayProblem('如果 $u = (1, 0)$，就停。', checkTex)).toBeNull()
    expect(sayProblem('这是 $\\frac{1$。', checkTex)).toContain('does not typeset')
    for (const bad of ['这是 $x。', '记住 **这个**', '用 `x`', '是 \\frac{1}{2}']) expect(sayProblem(bad, checkTex)).toContain('read aloud')
  })
  it('几次都改不对时，好的公式留着，坏的去掉记号', () => {
    expect(plainSay('先看 $x^2$，再看 **$\\frac{1$**。', checkTex)).toBe('先看 $x^2$，再看 frac{1。')
  })
  it('少写一个反斜杠的，还原回去', () => {
    // 式子都写在 $ 里的，外面的 v_id/2 留给配音整条念，不拆开
    expect(aloudOf(mended('电流 $I=2\\,\\mathrm{mA}$，v_id/2 是半边输入。'))).toContain('v id 除以 2')
    expect(mended('面积是 $2 \times 3$，斜率是 $\frac{1}{2}$，$\beta \neq 0$。')).toBe('面积是 $2 \\times 3$，斜率是 $\\frac{1}{2}$，$\\beta \\neq 0$。')
  })
})

it('存成的文件里，(−2, 0) 的负号贴着 2；减号照旧', () => {
  expect(tex('v = (-2, 0)')).toContain('<mrow><mo>−</mo><mn>2</mn></mrow>')
  for (const source of ['a - 2', 'x\\,-2', '\\begin{matrix} 1 \\\\[-2pt] 2 \\end{matrix}']) expect(tex(source)).not.toContain('<mrow><mo>−</mo><mn>2</mn></mrow>')
})

it('新版 DSH 给公式的样式改了名：两个名字都带上，上标才会缩小', () => {
  const html = bothNames(katex.renderToString('x^2'))
  expect(html).toContain('class="sizing katex-sizing reset-size6 size3 mtight"')
  expect(html).toContain('class="strut katex-strut"')
  expect(html.replace(/<[^>]*>/g, '')).toBe(katex.renderToString('x^2').replace(/<[^>]*>/g, ''))
})

describe('圈字的时机', () => {
  const mark = (snippet: string) => ({ type: 'mark' as const, target: 'a', snippet, style: 'circle' as const })
  it('圈的是公式，也等念到它才圈', () => {
    const lines = linesOf('先看这一整行在说什么，然后看这里的 $u + v$。')
    const { aloud } = lines[0]!
    const at = cueOf(mark('$u+v$'), lines)
    expect(at).toBeGreaterThan(aloud.length * 0.6)
    expect(at).toBeLessThanOrEqual(aloud.indexOf('u 加 v'))
  })
  it('圈的是普通字，和原来一样', () => { expect(cueOf(mark('坡度'), linesOf('我们先看坡度是多少。'))).toBe(2) })
  it('以前的课里圈 (1, 0)，念到「一逗号零」时圈', () => {
    const said = '这个箭头很特别，它的坐标就是一逗号零。'
    expect(Math.abs(cueOf(mark('(1, 0)'), linesOf(said)) - said.indexOf('一逗号零'))).toBeLessThanOrEqual(5)
  })
})

describe('头上的记号', () => {
  it.each([
    ['样本均值 $\\bar X$ 是估计量。', '样本均值 X 拔是估计量。'],
    ['$\\bar X^2$ 不是 $\\overline{X^2}$。', 'X 拔的平方不是 X 的平方，整体拔。'],
    ['比例 $\\hat{p}$，参数 $\\hat\\theta_2$。', '比例 p 帽，参数西塔帽 2。'],
    ['记 $\\tilde\\theta$，再看 $\\dot x = 2$、$\\ddot x$。', '记西塔波浪，再看 x 一点等于 2、x 两点。'],
    // 导师直接打出来的
    ['X̄ 是均值，ŷ 是预测值。', 'X 拔是均值，y 帽是预测值。'],
    ['The mean $\\bar X$ and $\\hat p$.', 'The mean X bar and p hat.'],
  ])('念出来：%s', (say, aloud) => { expect(aloudOf(say)).toBe(aloud) })

  it.each([
    ['线段 $\\overline{AB}$ 长 5。', '线段 A B 长 5。'],
    ['向量 $\\vec a$。', '向量 a。'],
    ['拼音 mā 和 ā。', '拼音 mā 和 ā。'],
  ])('不用念的不多念：%s', (say, aloud) => { expect(aloudOf(say)).toBe(aloud) })
})

describe('三位以上的数换成话再念：「3000」有的声音念成「三零零零」', () => {
  it.each([
    ['一共有 3000 个人。', '一共有三千个人。'], ['一共 $3{,}000$ 元。', '一共三千元。'], ['一共 $3\\,000$ 元。', '一共三千元。'], ['一共 3,000 元。', '一共三千元。'], ['一共 1 200 000 人。', '一共一百二十万人。'],
    ['x = 3000', 'x 等于三千'], ['$3000 \\times 2 = 6000$', '三千乘 2 等于六千'], ['$2^{10} = 1024$', '2 的 10 次方等于一千零二十四'],
    ['300、101、110、2200、10012、12345、100000', '三百、一百零一、一百一十、两千二百、一万零一十二、一万两千三百四十五、十万'], ['误差 1234.56', '误差一千二百三十四点五六'],
    ['跑了 3000 m，重 500 kg。', '跑了三千米，重五百千克。'], ['功率是 $3000\\text{ W}$。', '功率是三千瓦。'], ['面积 100 m²', '面积一百平方米'], ['$500 t$', '五百 t'], ['转速 3000 r/min。', '转速三千转每分钟。'],
    ['涨了 150%。', '涨了百分之一百五十。'], ['温度 -200 ℃', '温度负二百摄氏度'], ['比例 1:1000', '比例 1 比一千'], ['要 1000-3000 元', '要一千到三千元'], ['3000 年前', '三千年前'],
  ])('%s', (said, aloud) => { expect(aloudOf(said, true)).toBe(aloud) })

  it.each([
    ['P 和 $p$ 成对存在，所以是 1:1；', '大 P 和小 p 成对存在，所以是 1 比 1；'], ['就能算出 3:1。', '就能算出 3 比 1。'], ['表现型是 9:3:3:1。', '表现型是 9 比 3 比 3 比 1。'], ['按 2：1 配，或者 3∶1、1 : 4。', '按 2 比 1 配，或者 3 比 1、1 比 4。'],
    ['比例 1:2.5', '比例 1 比 2.5'], ['稀释成 1:20', '稀释成 1 比 20'], ['屏幕的长宽比是 16:10', '屏幕的长宽比是 16 比 10'], ['分子分母是 1:50', '分子分母是 1 比 50'],
  ])('没写成公式的比例也念「比」：%s', (said, aloud) => { expect(aloudOf(said, true)).toBe(aloud) })
  it.each(['8:30 上课', '下午 1:20 到', '比赛 12:45 开始', '录像放到 12:30:45', '1:05 出发', '步骤 1：2 加 3', '图 2：3 条线', '切片 a[1:3]', '地址 127.0.0.1:80'])('几点几分、编号后面的话不动：%s', (said) => { expect(aloudOf(said, true)).toBe(said) })
  it.each([['$1\\colon 2$', '1 比 2'], ['$3∶1$', '3 比 1'], ['$9:3:3:1$', '9 比 3 比 3 比 1'], ['$f:A\\to B$', 'f，A 到 B'], ['$f\\colon \\mathbb{R}\\to \\mathbb{R}$', 'f，R 到 R']])('公式里的冒号：%s', (said, aloud) => { expect(aloudOf(said, true)).toBe(aloud) })
  it('英文课里念 to', () => { expect(aloudOf('The ratio is 3:1, or 9:3:3:1. Class starts at 8:30 am.', false)).toBe('The ratio is 3 to 1, or 9 to 3 to 3 to 1. Class starts at 8:30 am.') })

  it.each([
    '2024 年', '2000 年前后', '从 1980 到 2020', '2024-12-29', '端口 8080', '访问 localhost:3000', 'IEEE 754 和 ISO 9001', '返回 404 错误', '电话 13800138000', '1080p', '等于 0.3000', '二进制 1010 就是 10', '12 个，25 页',
  ])('年份、编号这些不动：%s', (said) => { expect(aloudOf(said, true)).toBe(said) })
  it.each([
    ['取区间 [1,100]。', '取区间 [1,一百]。'],
    ['函数在区间 [1,100] 上连续。', '函数在区间 [1,一百] 上连续。'],
    ['x 的取值范围是 [1,100]。', 'x 的取值范围是 [1,一百]。'],
    ['区间 [1,100] 和 [200,300] 不相交。', '区间 [1,一百] 和 [二百,三百] 不相交。'],
    ['数组 [100,200,300] 里最大的是 300。', '数组 [一百,二百,三百] 里最大的是三百。'],
    ['点 (-100,200) 在第二象限。', '点，负一百,二百，在第二象限。'],
    ['取 0,100 两个数。', '取 0,一百两个数。'],
    ['共 (1,200 人)。', '共，一千二百人。'],
    ['取区间 [0,100)。', '取区间 [0,一百)。'],
    ['范围 [0,100]。', '范围 [0,一百]。'],
    ['积分区间 [1,100]。', '积分区间 [1,一百]。'],
    ['区间 [1,100] 的中点。', '区间 [1,一百] 的中点。'],
    ['取 $x_1$ ∈ [1,100]。', '取 x 1 属于 [1,一百]。'],
    ['取区间 [-500,200]。', '取区间 [负五百,二百]。'],
    ['取区间 (-100,200]。', '取区间 (负一百,二百]。'],
    ['取区间 [ 1,100 ]。', '取区间 [ 1,一百 ]。'],
    ['共 1,100 人，另有 1,200,000 元。', '共一千一百人，另有一百二十万元。'],
    ['取区间 (-100,200)。', '取区间，负一百,二百。'],
    ['取区间 [1,100.5]。', '取区间 [1,一百点五]。'],
    ['范围是闭区间 [1,100]。', '范围是闭区间 [1,一百]。'],
    ['取 x ∈ [1,100]。', '取 x 属于 [1,一百]。'],
    ['取 $x$ ∈ [1,100]。', '取 x 属于 [1,一百]。'],
    ['取区间为 [−1,100]。', '取区间为 [ 负 1,一百]。'],
    ['将区间 [1,100] 平移到 [2,101]。', '将区间 [1,一百] 平移到 [2,一百零一]。'],
    ['把区间 [0,1] 映射到 [-1,100]。', '把区间 [0,1] 映射到 [-1,一百]。'],
    ['把区间 [1,100] 映射到 [0,1]。', '把区间 [1,一百] 映射到 [0,1]。'],
    ['在区间 [1,100] 上取值。', '在区间 [1,一百] 上取值。'],
    ['价格区间为（1,100）至（1,200）元。', '价格区间为，一千一百，至，一千二百，元。'],
    ['合计 [10,000]。', '合计 [一万]。'],
    ['合计 [-1,000]。', '合计 [负一千]。'],
    ['区间 [1,000]。', '区间 [一千]。'],
    ['合计 [1,200,000]。', '合计 [一百二十万]。'],
    ['合计 [1,100 元]。', '合计 [一千一百元]。'],
  ])('区间端点分开念，千位照常合起来：%s', (text, aloud) => {
    expect(aloudOf(text)).toBe(aloud)
  })
  it('同一句中的区间和人数分开处理，字幕保持原样', () => {
    const text = '取区间 [1,100]，另有 1,100 名学生。'
    expect(linesOf(text)).toEqual([{ text, aloud: '取区间 [1,一百]，另有一千一百名学生。' }])
  })
  it('公式里的年份也不动；英文照原样；字幕上还是数字', () => {
    expect(aloudOf('在 $2024$ 年', true)).toBe('在 2024 年')
    expect(aloudOf('在 1914-1918 年', true)).toBe('在 1914 年到 1918 年')
    expect(aloudOf('There are 3000 people.', false)).toBe('There are 3000 people.')
    expect(shownOf('一共有 3000 个人。')).toBe('一共有 3000 个人。')
  })
})

describe('算式里的记号都要念出来', () => {
  const heard = (say: string): string => linesOf(`所以 ${say}。`)[0]!.aloud.replace(/^所以\s?|。$/g, '')
  it.each([
    ['a+b', 'a 加 b'], ['a-b', 'a 减 b'], ['a*b', 'a 乘 b'], ['a/b', 'a 除以 b'], ['x+1', 'x 加 1'], ['−3', '负 3'], ['-x', '负 x'], ['a<b', 'a 小于 b'], ['F=ma', 'F 等于 m a'], ['y=kx+b', 'y 等于 k x 加 b'],
    ['3-5 题', '3 到 5 题'], ['tan x', '正切 x'], ['cosθ', '余弦西塔'], ['sinx/x', '正弦 x 除以 x'], ['log₂8', 'log 以 2 为底 8'], ['α 和 β', '阿尔法和贝塔'], ['√2', '根号 2'], ['v=5 m/s', 'v 等于 5 米每秒'],
    ['x→0', 'x 趋近于 0'], ['n→∞', 'n 趋近于无穷大'], ['A→B', 'A 到 B'], ['lim(x→0) sinx/x = 1', '当 x 趋近于 0 的时候，正弦 x 除以 x 的极限等于 1'],
  ])('直接打出来的：%s', (say, aloud) => { expect(heard(say)).toBe(aloud) })
  it.each([
    [String.raw`$x \to 0$`, 'x 趋近于 0'], [String.raw`$\tan x$`, '正切 x'], [String.raw`$\cos^{-1} x$`, '反余弦 x'], [String.raw`$\frac12$`, '2 分之 1'], [String.raw`$-\frac16$`, '负 6 分之 1'], [String.raw`$\frac1{20}$`, '20 分之 1'], [String.raw`$θ+π$`, '西塔加派'],
  ])('公式里的：%s', (say, aloud) => { expect(heard(say)).toBe(aloud) })
  it.each(['C++', 'p-n 结', 'F-16', 'x-ray', 'beta 版'])('不是算式的不动：%s', (say) => { expect(heard(say)).toBe(say) })
  it('字幕不变', () => { expect(linesOf('当 x→0 时，看 tan x。').map(({ text }) => text).join('')).toBe('当 $x$→0 时，看 tan x。') })
})
