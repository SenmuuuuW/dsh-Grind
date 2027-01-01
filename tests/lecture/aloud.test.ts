/** 各科的记号和公式，配音念出来对不对。以前漏念的、念反的都在这里。 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { readTex } from '../../src/model/lecture/aloud.js'
import { linesOf } from '../../src/model/lecture/said.js'

const r = String.raw
/** 这一步说的话里带着这条公式，念出来是什么。`about`：这一步在讲什么。 */
const heard = (say: string): string => linesOf(say).map(({ aloud }) => aloud).join('')
const read = (tex: string, about = '这里'): string => heard(`${about}，$${tex}$，完。`).slice(about.length + 1).replace(/，?完。$/, '')

describe('记号不能悄悄漏掉', () => {
  it.each([
    [r`a \ll b`, 'a 远小于 b'], [r`a \gg b`, 'a 远大于 b'], [r`a \leqslant b`, 'a 小于等于 b'], [r`a \simeq b`, 'a 约等于 b'], [r`x := 3`, 'x 定义为 3'], [r`f \triangleq g`, 'f 定义为 g'], [r`a \lesssim b`, 'a 小于约等于 b'],
    [r`\triangle ABC \cong \triangle DEF`, '三角形 A B C 全等于三角形 D E F'], [r`G \cong H`, 'G 同构于 H'], [r`AB \nparallel CD`, 'A B 不平行于 C D'], [r`a \nleq b`, 'a 不小于等于 b'],
    [r`a \equiv b \pmod{n}`, 'a 同余于 b，模 n'], [r`a \bmod n`, 'a 模 n'], [r`3 \mid n`, '3 整除 n'], [r`3 \nmid n`, '3 不整除 n'],
    [r`\neg p`, '非 p'], [r`p \land q`, 'p 且 q'], [r`p \lor q`, 'p 或 q'], [r`p \oplus q`, 'p 异或 q'], [r`p \leftrightarrow q`, 'p 等价于 q'], [r`\nexists x`, '不存在 x'], [r`\exists! x`, '存在唯一的 x'], [r`\Gamma \vdash \varphi`, '伽马推出斐'],
    [r`A \supset B`, 'A 包含 B'], [r`A \subsetneq B`, 'A 真包含于 B'], [r`A \setminus B`, 'A 去掉 B'], [r`A^c`, 'A 的补集'], [r`\complement_U A`, 'A 在 U 里的补集'], [r`\overline{A \cup B}`, 'A 并 B，整体的补集'],
    [r`\bigcup_{i=1}^{n} A_i`, '求并集，i 从 1 到 n，A i'], [r`\{x \mid x > 0\}`, '集合，x 满足 x 大于 0'], [r`\{x : x > 0\}`, '集合，x 满足 x 大于 0'], [r`x \in \{0, 1\}`, 'x 属于集合 0，1'],
  ])('%s', (tex, said) => { expect(read(tex)).toBe(said) })

  it('公式里能写的记号，没有一个是悄悄跳过的，也没有一个把反斜杠交给语音', () => {
    const katex = dirname(createRequire(import.meta.url).resolve('katex/package.json'))
    const source = readFileSync(join(katex, 'src/symbols.ts'), 'utf8')
    const names = [...new Set([...source.matchAll(/["'](\\\\[a-zA-Z]+)["']/g)].map(([, name]) => name!.slice(1)))]
    expect(names.length).toBeGreaterThan(300)
    // 括号、空格、只管样子的，本来就不念
    const quiet = /^\\(?:prime|[lr](?:angle|vert|Vert|brace|brack|paren|floor|ceil|moustache|group)|space|nobreakspace|nobreak|allowbreak|Vert|not|text(?:braceleft|braceright|bardbl|quote\w+)|vec|quad|qquad)$/
    expect(names.filter((name) => !quiet.test(name) && /^x，? ?y$/.test(readTex(`x ${name} y`, true)))).toEqual([])
    expect(names.filter((name) => /[\\{}^_$]/.test(readTex(`x ${name} y`, true) + readTex(`x ${name} y`, false)))).toEqual([])
  })
})

describe('微积分', () => {
  it.each([
    [r`\frac{d^2 y}{dx^2}`, 'y 对 x 的二阶导数'], [r`\frac{\partial^2 f}{\partial x \partial y}`, 'f 对 x，y 的二阶偏导数'], [r`\frac{d}{dx} x^2`, '对 x 求导，x 的平方'], [r`\frac{dy}{dx}`, 'd y 比 d x'],
    [r`f^{(n)}(x)`, 'f 的 n 阶导数 x'], [r`f^{-1}(x)`, 'f 的反函数 x'], [r`\iint_D f \, dx\,dy`, '在 D 上二重积分，f d x d y'], [r`\oint_C \vec{F} \cdot d\vec{r}`, '沿 C 环路积分，F 点乘 d r'],
    [r`F(x)\Big|_a^b`, 'F x，从 a 到 b 代入'], [r`f'(x)|_{x=0}`, 'f 撇 x，在 x 等于 0 处'], [r`\nabla \cdot \vec{F}`, 'F 的散度'], [r`\nabla \times \vec{F}`, 'F 的旋度'], [r`\nabla^2 \varphi`, '拉普拉斯斐'], [r`\nabla_\theta J`, '对西塔求梯度，J'],
    [r`\sum_i x_i`, '对 i 求和，x i'], [r`\sup_{x \in A} f(x)`, '对 x 属于 A 取上确界，f x'], [r`\max_x f(x)`, '对 x 取最大值，f x'], [r`\arg\max_x f(x)`, '对 x 取最大值点，f x'], [r`\sinh x`, '双曲正弦 x'],
    [r`\limsup_{n \to \infty} a_n`, '当 n 趋近于无穷大时，a n 的上极限'], [r`\left(\frac{\partial U}{\partial V}\right)_T`, '偏 U 比偏 V，保持 T 不变'],
  ])('%s', (tex, said) => { expect(read(tex)).toBe(said) })
})

describe('代数和线代', () => {
  it.each([
    [r`1 + 2 + \cdots + n`, '1 加 2，一直加到 n'], [r`x_{n+1} = 2x_n`, 'x 下标 n 加 1，等于二 x n'], [r`\binom{n}{k}`, 'n 选 k 的组合数'], [r`C_5^2`, '5 选 2 的组合数'], [r`2\frac{1}{3}`, '2 又 3 分之 1'], [r`(n-1)!`, 'n 减 1，整体的阶乘'],
    [r`0.\dot{3}`, '零点三，三循环'], [r`\lfloor x \rfloor`, 'x 向下取整'], [r`(0, 1]`, '0 到 1 的左开右闭区间'], [r`(0, +\infty)`, '0 到正无穷大的开区间'], [r`n(n-1)`, 'n，乘 n 减 1'], [r`f(x+1)`, 'f，x 加 1'], [r`p^2(1-p)`, 'p 的平方，乘 1 减 p'],
    [r`f(x) = \begin{cases} x, & x \ge 0 \\ 0, & \text{其他} \end{cases}`, 'f x 等于 x，当 x 大于等于 0 的时候；0，其他'],
    [r`A^{-1}`, 'A 的逆'], [r`A^\dagger`, 'A 的共轭转置'], [r`A^{\mathsf{T}}`, 'A 的转置'], [r`\det(A - \lambda I)`, 'A 减兰姆达 I，整体的行列式'], [r`\operatorname{rank}(A)`, 'A 的秩'], [r`\ker T`, 'T 的核'], [r`\langle u, v \rangle`, 'u 和 v 的内积'], [r`\|x\|_2`, 'x 的 2 范数'],
    [r`V^\perp`, 'V 的正交补'], [r`\mathbb{R}^n`, 'R n'], [r`A \succ 0`, 'A 正定'], [r`\begin{vmatrix} a & b \\ c & d \end{vmatrix}`, '行列式，第 1 行 a、b，第 2 行 c、d'],
  ])('%s', (tex, said) => { expect(read(tex)).toBe(said) })
})

describe('概率、物理、化学、计算机', () => {
  it.each([
    [r`P(A|B)`, 'P A，给定 B'], [r`\mathbb{E}[X]`, 'X 的期望'], [r`E(X \mid T)`, '给定 T 时 X 的条件期望'], [r`\operatorname{Cov}(X, Y)`, 'X 和 Y 的协方差'], [r`X_n \xrightarrow{P} X`, 'X n 依概率收敛到 X'], [r`X_n \xrightarrow{d} X`, 'X n 依分布收敛到 X'],
    [r`X \overset{\text{i.i.d.}}{\sim} F`, 'X 独立同分布于 F'], [r`H_0: \mu = 0`, 'H 0，缪等于 0'], [r`t_{\alpha/2}`, 't 2 分之阿尔法'], [r`D_{KL}(P \| Q)`, 'D K L，P 相对于 Q'], [r`\mathbf{1}_{A}`, 'A 的示性函数'],
    [r`\langle\phi|\psi\rangle`, '左矢斐，右矢普赛'], [r`|\psi|^2`, '普赛的模的平方'], [r`30^\circ 15'`, '30 度 15 分'], [r`E^\ominus`, 'E 标准'], [r`R_1 \parallel R_2`, 'R 1 并联 R 2'],
    [r`\mathrm{Na^+}`, 'N a 正'], [r`\mathrm{SO_4^{2-}}`, 'S O 4 2 负'], [r`2\text{H}_2 + \text{O}_2 \to 2\text{H}_2\text{O}`, '二 H 2 加 O 2，生成二 H 2 O'], [r`\mathrm{N_2 + 3H_2 \rightleftharpoons 2NH_3}`, 'N 2 加三 H 2，可逆生成二 N H 3'],
    [r`\mathrm{CaCO_3} \xrightarrow{\Delta} \mathrm{CaO} + \mathrm{CO_2}\uparrow`, 'C a C O 3，加热生成 C a O 加 C O 2，气体'], [r`\ce{Fe^3+}`, 'F e 3 正'], [r`[\mathrm{H^+}] = 0.1`, 'H 正的浓度等于 0.1'],
    [r`^{14}_{6}\text{C}`, '碳 14'], [r`{}^{235}_{92}\mathrm{U}`, '铀二三五'], [r`1s^2 2s^2 2p^6`, '1 s 2，2 s 2，2 p 6'], [r`(1011)_2`, '二进制一零一一'], [r`(FF)_{16}`, '十六进制 F F'], [r`\lambda x. x`, '兰姆达 x，x'],
  ])('%s', (tex, said) => { expect(read(tex)).toBe(said) })

  it('一个个字母的牛、焦、方差这些不是化学式', () => {
    expect(read(r`F = 5\ \mathrm{N}`)).toBe('F 等于 5 牛')
    expect(read(r`\mathrm{Var}(X)`)).toBe('X 的方差')
    expect(read(r`U \cap S = V`)).toBe('U 交 S 等于 V')
  })
})

describe('同一个记号，看在讲什么', () => {
  it.each([
    ['这个门电路', r`Y = \overline{AB}`, 'Y 等于 A B，整体取非'], ['看线段', r`\overline{AB} = 5`, 'A B 等于 5'], ['这个子空间', r`U \oplus W`, 'U 直和 W'],
    ['矩阵里', r`a_{12}`, 'a 一二'], ['数列里', r`a_{12}`, 'a 12'], ['矩阵 A 可逆', r`|A| \ne 0`, 'A 的行列式不等于 0'], ['这个复数', r`|z|`, 'z 的模'], ['这个集合', r`|A|`, 'A 的元素个数'], ['算一下', r`|x|`, 'x 的绝对值'],
    ['随机变量的方差', r`D(X) = 4`, 'X 的方差等于 4'], ['位运算', r`1 \ll 3`, '1 左移 3'], ['卷积', r`f * g`, 'f 卷积 g'], ['增广矩阵', r`A \mid b`, 'A，b'], ['联合概率', r`p^T(1-p)^{n-T}`, 'p 的 T 次方，乘 1 减 p，整体的 n 减 T 次方'], ['权重向量', r`w^T x`, 'w 的转置 x'],
  ])('%s：%s', (about, tex, said) => { expect(read(tex, about)).toBe(said) })
})

describe('没写成公式、直接打出来的', () => {
  it.each([
    ['已知 ¬(p∧q)，继续。', '已知非，p 且 q，继续。'], ['对 ∀x∈ℝ 成立。', '对所有 x 属于 R 成立。'], ['当 a≪b 时成立。', '当 a 远小于 b 时成立。'], ['∛8 是几？', '8 的 3 次方根是几？'], ['矩阵 A⁻¹ 存在。', '矩阵 A 的逆存在。'], ['数列 aₙ 递增。', '数列 a n 递增。'],
    ['这里 |x| 最小。', '这里 x 的绝对值最小。'], ['取 ½ 杯水。', '取 2 分之 1 杯水。'], ['铁离子 Fe³⁺ 显黄色。', '铁离子 F e 3 正显黄色。'], ['生成 BaSO₄↓ 了。', '生成 B a S O 4，沉淀了。'], ['CaCO₃→CaO+CO₂↑ 要加热。', 'C a C O 3，生成 C a O 加 C O 2，气体要加热。'],
    ['浓度是 5‰。', '浓度是千分之 5。'], ['先复习→再考试。', '先复习，再考试。'], ['新参数 = 旧参数 − 学习率 × 梯度。', '新参数等于旧参数减学习率乘梯度。'],
  ])('%s', (say, said) => { expect(heard(say)).toBe(said) })

  it('不是式子的一个字不动', () => {
    for (const say of ['CPU 和 USB3 都要用。', 'I 级和 II 级不一样。', 'H2O 和 CO2 都见过。', 'PC、HI、NO 是缩写。', 'WiFi 6 比较快。']) expect(heard(say)).toBe(say)
  })
})

it('公式前面刚说过的词，不像说重了', () => {
  expect(heard(r`磁场的散度 $\nabla \cdot \vec{B} = 0$。`)).toBe('磁场的散度，B 的散度等于 0。')
  expect(heard(r`随机变量的期望 $E(X) = np$。`)).toBe('随机变量的期望，X 的期望等于 n p。')
  expect(heard(r`二进制数 $(1011)_2$ 等于 11。`)).toBe('二进制数一零一一等于 11。')
  expect(heard(r`铀 $^{235}_{92}\text{U}$ 会裂变。`)).toBe('铀二三五会裂变。')
  expect(heard(r`集合 $\{x \mid x > 0\}$ 不空。`)).toBe('集合 x 满足 x 大于 0 不空。')
  expect(heard(r`一共 $C_5^2$ 种选法。`)).toBe('一共 5 选 2 种选法。')
  expect(heard(r`当 $x \to 0$ 时，$\lim_{x \to 0} f(x) = 1$。`)).toBe('当 x 趋近于 0 的时候，f x 的极限等于 1。')
})

it('括号前面省掉的「乘」要说出来', () => {
  expect(read(r`4.5(1.8-2)^2+1`)).toBe('4.5，乘 1.8 减 2，整体的平方，加 1')
  expect(read(r`0-\frac{1}{3}(-3) = 1`)).toBe('0 减 3 分之 1 乘负 3 等于 1')
  expect(read(r`y = a(x-h)^2+k`)).toBe('y 等于 a，乘 x 减 h，整体的平方，加 k')
  expect(read(r`\frac{1}{2}(a+b)h`)).toBe('2 分之 1，乘 a 加 b，乘 h')
  expect(read(r`f(x-1)^2`)).toBe('f x 减 1，整体的平方')
  expect(read(r`P(B|A)P(A)`)).toBe('P B，给定 A，乘 P A')
  expect(read(r`\sqrt{n}\|x\|_2`)).toBe('根号 n，乘 x 的 2 范数')
  expect(read(r`g_m(r_o \parallel R_D)`)).toBe('g m，小 r o 并联大 R D')
  expect(read(r`D(P \| Q)`)).toBe('D，P 相对于 Q')
  expect(read(r`(3,2)+(-1,4)`)).toBe('3，2，加，负 1，4')
})

it('「等于 2 时」听着像「等于 20」，说「的时候」；真是钟点的不动', () => {
  expect(heard('$w = 2$ 时等于 1，$w = 4$ 时 $4.5$ 倍。')).toBe('w 等于 2 的时候等于 1，w 等于 4 的时候 4.5 倍。')
  for (const say of ['下午 3 时出发，到 5 时 20 分到。', '时间是 3 时整。', '电能是 3 千瓦时。', '取 2 时间单位。']) expect(heard(say)).toBe(say)
})

it('英文也不漏', () => {
  const english = (tex: string): string => linesOf(`Note that $${tex}$ holds.`)[0]!.aloud.replace(/^Note that | holds\.$/g, '')
  expect(english(r`\neg p \lor q`)).toBe('not p or q')
  expect(english(r`\frac{d^2 y}{dx^2}`)).toBe('the second derivative of y with respect to x')
  expect(english(r`\nabla \times \vec{E}`)).toBe('the curl of E')
  expect(english(r`\begin{pmatrix} 1 & 2 \\ 3 & 4 \end{pmatrix}`)).toBe('row 1: 1, 2; row 2: 3, 4')
  expect(english(r`20\ ^\circ\text{C}`)).toBe('20 degrees Celsius')
})

it('写坏的公式也念得对', () => {
  expect(read(r`frac{1}{2} \tims x`)).toBe('2 分之 1 乘 x')
  expect(read(r`\frac{1}{2`)).toBe('2 分之 1')
  expect(read('\\\\sin x')).toBe('正弦 x')
})

it('括号没配对也不会停不下来', () => {
  const at = Date.now()
  for (const odd of ['('.repeat(200), '[(⊙'.repeat(200), '|x'.repeat(400), r`\langle x|`.repeat(200)]) expect(readTex(`${odd}x`, true)).toContain('x')
  expect(Date.now() - at).toBeLessThan(3000)
})
