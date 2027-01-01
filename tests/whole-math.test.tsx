import katex from 'katex'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'

import { Label } from '../src/client/ui/label.js'
import { Words } from '../src/client/ui/words.js'
import { findSnippet, parseInk, unitsOf } from '../src/model/lecture/ink.js'
import { piecesOf, plainMath } from '../src/model/lecture/labels.js'
import { wrapText } from '../src/model/lecture/layout.js'
import { dollared } from '../src/model/lecture/loose.js'
import { linesOf } from '../src/model/lecture/said.js'
import { notesMarkdown } from '../src/model/course/notes.js'

const failed = (text: string): string[] => [...text.matchAll(/\$([^$]+)\$/g)].map(([, tex]) => tex!).filter((tex) => katex.renderToString(tex, { throwOnError: false, strict: 'ignore' }).includes('katex-error'))
const outside = (text: string): string => text.replace(/\$[^$]*\$/g, '')

// 大半是从真课里找出来的
describe('没写 $ 的一整条式子', () => {
  it.each([
    ['(1+1/x)^x 在 x 趋近无穷大时', '$(1+1/x)^{x}$ 在 x 趋近无穷大时'], ['导数是 nx^(n−1)', '导数是 $nx^{n-1}$'], ['把 y=e^(rx) 代入', '把 $y=e^{rx}$ 代入'],
    ['套公式后，[uv]_a^b 要代入', '套公式后，$[uv]_{a}^{b}$ 要代入'], ['x_{k+1} = Ax_k 趋向哪里', '$x_{k+1} = Ax_{k}$ 趋向哪里'], ['第 i 个样本 x^(i)', '第 i 个样本 $x^{(i)}$'],
    ['The limit of (1+1/x)^x is e.', 'The limit of $(1+1/x)^{x}$ is e.'], ['a_1x_1+a_2x_2=b', '$a_{1}x_{1}+a_{2}x_{2}=b$'], ['选 (n−1)x^n', '选 $(n-1)x^{n}$'],
  ])('%s', (written, shown) => { expect(dollared(written)).toBe(shown); expect(dollared(shown)).toBe(shown) })
  it.each(['F(x)=∫_a^x f(t)dt', 'y=e^(−∫P dx)(∫Q e^(∫P dx) dx+C)', '∑a_n(x−x0)^n', 'R_i ← R_i + kR_j', 'w ← w − η·(1/N)∑∇L_i(w)', 'e^(-5λ) λ^(y1+...+y5) / y!', 'σ^2=E[(X-μ)^2]', 'C_n^k p^k (1-p)^(n-k)', '√(b^2-4ac)', 'log_2(8)=3',
    'sin^2(x)+cos^2(x)=1', 'lim_(x→0) sin(x)/x=1', 'e^(iπ)+1=0', 'n_i^2=N_cN_v e^(-E_g/kT)', "f'(x)=2x^(2-1)", '||x||_2', 'P_(B←C)', 'f_i(e_j)', 'e^(At)=Ve^(Λt)V⁻¹', 'x̄_n'])('%s 排得出来，不露记号', (text) => {
    const out = dollared(`这里 ${text}，再看`)
    expect(failed(out)).toEqual([])
    expect(outside(out)).not.toMatch(/[_^]/)
  })
  it.each([
    ['以 softmax(QK^T/√d_k)V 计算输出', '以 $\\operatorname{softmax}(QK^{T}/\\sqrt{d_{k}})V$ 计算输出'], ['FFN(x)=max(0, xW_1+b_1)W_2+b_2', '$\\operatorname{FFN}(x)=\\max (0, xW_{1}+b_{1})W_{2}+b_{2}$'],
    ['PE(pos,2i)=sin(pos/10000^(2i/d_model))', '$\\operatorname{PE}(\\mathrm{pos},2i)=\\sin (\\mathrm{pos}/10000^{2i/d_{\\mathrm{model}}})$'], ['除以 √d_k 再算', '除以 $\\sqrt{d_{k}}$ 再算'],
    ['head_i=Attention(QW_i^Q, KW_i^K, VW_i^V)', '$\\mathrm{head}_{i}=\\operatorname{Attention}(QW_{i}^{Q}, KW_{i}^{K}, VW_{i}^{V})$'],
  ])('论文里的 %s', (written, shown) => { expect(dollared(written)).toBe(shown); expect(failed(shown)).toEqual([]) })
  it.each(['my_func(QK^T)', 'softmax(scores_list)', 'head_i 是第 i 个头'])('%s 照旧不动', (text) => { expect(dollared(text)).toBe(text) })
  it.each(['a[i]^b[j]', '[^abc]', 'git@x_y.com', 'https://a.com/x_y^2', 'learning_rate_1', 'max_len = 3', 'log_file', '`(a)^x`', 'f_x(1)', 'x_train_set'])('%s 不是式子，不动', (text) => { expect(dollared(text)).toBe(text) })
  it('单位和化学式写成正体', () => {
    expect(['9.8 m/s^2', '5 cm^3', 'H_2O 和 CO_2', 'SO_4^2-', 'Fe^3+ 和 Na^+', 'Ca(OH)_2'].map(dollared)).toEqual(['9.8 m/s²', '5 cm³', 'H₂O 和 CO₂', 'SO₄²⁻', 'Fe³⁺ 和 Na⁺', 'Ca(OH)₂'])
    // 一个字母的是一个量，不是元素
    expect(dollared('原假设 H_0')).toBe('原假设 $H_0$')
  })
  it('字幕里也不从中间拆开', () => {
    expect(linesOf('极限 (1+1/x)^x 等于 e。')[0]!.text).toBe('极限 $(1+1/x)^{x}$ 等于 $e$。')
    expect(linesOf('样本均值 x̄ 靠近 μ。')[0]!.text).toBe('样本均值 $x̄$ 靠近 μ。')
  })
  it('板书里照原话圈得到', () => {
    const units = unitsOf(parseInk('导数是 nx^(n−1)，水是 H_2O，w ← w − η·g_t。'))
    for (const words of ['nx^(n−1)', 'nx^(n-1)', '导数是 nx^(n−1)', 'H_2O', 'w ← w − η·g_t']) expect(findSnippet(units, words), words).not.toBeNull()
  })
  it('复习考试的题目、选项用的也是这一套', () => {
    const html = renderToStaticMarkup(<Words text="$x^n$ 的导数是 nx^(n−1)" />).replace(/<annotation[\s\S]*?<\/annotation>/g, '').replace(/<[^>]+>/g, '')
    expect(html).not.toMatch(/[_^$]/)
  })
})

describe('存成文件的笔记', () => {
  it('没写 $ 的式子补上，列表记号、表格的竖线和本来就是公式的不动', () => {
    const text = notesMarkdown('导数 nx^(n−1)', [{ id: 'l_1', no: 1, title: '极限 (1+1/x)^x', pauses: [], slips: [{ kind: 'table', text: '', rows: [['量', '写法'], ['方差', 'σ^2=E[(X−μ)^2]']], part: 's_1' }],
      sheet: { words: [{ word: '更新', def: '每步走一点', tex: 'w_{t+1}=w_t-g_t' }], learned: ['(a+b)^2 展开', 'nx^(n−1)'] },
      missed: [{ question: 'x^n 的导数？', answer: 'nx^(n−1)', why: '指数拿到前面' }] }], 'zh', '2026-12-29')
    expect(text).toContain('# 导数 $nx^{n-1}$')
    expect(text).toContain('- $(a+b)^{2}$ 展开\n- $nx^{n-1}$')
    expect(text).toContain('$w_{t+1}=w_t-g_t$')
    expect(text).toMatch(/\| 方差 \| \$.*\$ \|/)
    expect(text.replace(/\$[^$]*\$/g, '')).not.toMatch(/[_^$]/)
  })
})

describe('图上的标签', () => {
  it.each([
    ['$V_{CC}$', 'V_(CC)'], ['v_id', 'v_(id)'], ['$\\frac{a+b}{2}$', '(a+b)/2'], ['$\\sqrt{x+1}$', '√(x+1)'], ['$\\bar{x}$', 'x̄'], ['$90^\\circ$', '90°'], ['$\\mathbb{R}^n$', 'ℝⁿ'], ['$\\eta \\propto \\xi$', 'η ∝ ξ'],
    ['$\\left(x\\right)$', '(x)'], ['$e^{-E_g/kT}$', 'e^(-E_(g)/kT)'], ['H_2O', 'H₂O'], ['snake_case', 'snake_case'], ['a_b.py', 'a_b.py'],
  ])('%s', (from, to) => { expect(plainMath(from)).toBe(to) })
  it('下标真的放低、变小，后面的字回到原来的高度', () => {
    expect(piecesOf('V_(CC)+e^(-E_(g)/kT)')).toEqual([{ text: 'V', shift: 0 }, { text: 'CC', shift: -1 }, { text: '+e', shift: 0 }, { text: '-Eg/kT', shift: 1 }])
    const html = renderToStaticMarkup(<text><Label text="V_(CC)=5" /></text>)
    expect(html).toContain('font-size="72%"')
    expect(html.replace(/<[^>]+>/g, '')).toBe('VCC=5')
    expect([...html.matchAll(/dy="(-?[\d.]+)em"/g)].map(([, dy]) => Number(dy))).toEqual([0.306, -0.22])
    expect(renderToStaticMarkup(<text><Label text="f(x)" /></text>)).toBe('<text>f(x)</text>')
  })
  it('折行不会从下标中间断开', () => { for (const line of wrapText('V_(CC)V_(DD)V_(EE)V_(GS)', 40, 14)) expect(line.split('(').length).toBe(line.split(')').length) })
})
