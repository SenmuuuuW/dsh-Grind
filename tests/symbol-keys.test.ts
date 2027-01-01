/** 符号面板：哪一组排前面、插进去什么、光标停在哪、打英文名能不能换；插进去的写法程序认不认得。 */
import { describe, expect, it } from 'vitest'

import { dollared } from '../src/model/lecture/loose.js'
import { aloudOf } from '../src/model/lecture/said.js'
import { filled, groupsFor, namedBefore, SYMBOLS, wayOut } from '../src/model/symbol-keys.js'

describe('哪一组排最前面', () => {
  it.each([
    ['信号与系统', 'calculus'], ['高等数学：极限和导数', 'calculus'], ['Signals and Systems', 'calculus'], ['离散数学', 'sets'], ['初二几何：全等三角形', 'sets'],
    ['概率论与数理统计', 'greek'], ['大学物理：电路', 'greek'], ['Python 列表', 'common'], ['Biological cells', 'common'], ['', 'common'],
  ])('%s → %s', (topic, first) => {
    const groups = groupsFor(topic)
    expect(groups[0]).toBe(first)
    expect([...groups].sort()).toEqual(Object.keys(SYMBOLS).sort())
  })
  it('每组里按键不重样，中英文都有名字', () => {
    for (const keys of Object.values(SYMBOLS)) {
      expect(new Set(keys.map(({ show }) => show)).size).toBe(keys.length)
      for (const { name } of keys) expect(name.every(Boolean)).toBe(true)
    }
  })
})

describe('插进去以后光标停在哪', () => {
  const put = (words: string, chosen?: string): string => { const out = filled(words, chosen); return `${out.words.slice(0, out.caret)}|${out.words.slice(out.caret)}` }
  it('停在第一个空着的地方；选中的字放进去，光标去下一个', () => {
    expect(put('α')).toBe('α|')
    expect(put('√(▮)')).toBe('√(|)')
    expect(put('(▮)/()')).toBe('(|)/()')
    expect(put('√(▮)', 'x+1')).toBe('√(x+1)|')
    expect(put('(▮)/()', 'a+b')).toBe('(a+b)/(|)')
  })
  it('写完一个括号，能去下一个空括号，或者跳到外面', () => {
    expect(wayOut('(a)/()', 2)).toBe(5)
    expect(wayOut('∫_(0)^()', 4)).toBe(7)
    expect(wayOut('(a)/(b)', 2)).toBe(3)
    expect(wayOut('√(x)+1', 3)).toBe(4)
    expect(wayOut('√(x)+1', 2)).toBeUndefined()
    expect(wayOut('x', 1)).toBeUndefined()
  })
})

describe('打英文名换成符号', () => {
  const at = (text: string): string | undefined => { const found = namedBefore(text, text.length); return found && `${found.from} ${found.key.show}` }
  it('希腊字母直接打，别的要带反斜杠', () => {
    expect(at('相位是 alpha')).toBe('4 α')
    expect(at('2pi')).toBe('1 π')
    expect(at('Delta')).toBe('0 Δ')
    expect(at('\\int')).toBe('0 ∫')
    expect(at('x \\le')).toBe('2 ≤')
    for (const text of ['to', 'in', 'sum', 'alphabet', 'pie', 'C:\\temp', 'a']) expect(at(text), text).toBeUndefined()
  })
  it('光标在词中间不提示', () => expect(namedBefore('alphabet', 5)).toBeUndefined())
})

describe('插进去的写法，程序认得', () => {
  it('写了上下标的，显示时排成公式', () => {
    expect(dollared('e^(jωt)')).toBe('$e^{jωt}$')
    expect(dollared('x_(n+1)')).toBe('$x_{n+1}$')
    expect(dollared('∫_(0)^(∞) f(t)dt')).toContain('$∫_{0}^{∞}')
    expect(dollared('∑_(n=0)^(∞) x[n]')).toContain('$∑_{n=0}^{∞}')
  })
  it.each([
    ['e^(j2πft)', 'e 的 j 2 派 f t 次方'], ['x^(-1)', 'x 的负 1 次方'], ['∫_(0)^(∞) f(t)dt', '从 0 到无穷大积分，f t d t'], ['∑_(n=0)^(∞) x[n]', '求和，n 从 0 到无穷大，x n'],
    ['x(t)∗h(t)', 'x(t) 卷积 h(t)'], ['2∗3', '2 乘 3'], ['ℱ[x(t)]', '傅里叶变换 x(t)'], ['d/dt x(t)', '对 t 求导，x t'], ['∀x∈ℝ', '对所有 x 属于 R'], ['¬p∧q', '非 p 且 q'], ['p∨q', 'p 或 q'], ['A=∅', 'A 等于空集'],
  ])('%s 念「%s」', (text, said) => expect(aloudOf(text, true)).toBe(said))
  it('代码和英文不当成式子', () => {
    for (const text of ['a_b.py', 'x^(hello world)', 'snake_(case)']) expect(aloudOf(text, true)).toContain(text.slice(1).replace(/^.*?\(/, '('))
  })
  it('面板上每个符号，念出来都不剩看不懂的记号', () => {
    // 单独一个 ≤ 不成式子，放在两个字母中间再念
    for (const { show, put = show } of Object.values(SYMBOLS).flat()) {
      const text = /^[²³ⁿ₁₂^_′°]/.test(put) ? `x${filled(put, 'n').words}` : /[▮(a-z]/.test(put) || SYMBOLS.greek.some((one) => one.show === show) ? filled(put, 'x').words.replace('()', '(b)') : /[∴∵]/.test(put) ? `${put}x=1` : `a${put}b`
      expect(aloudOf(`这里是 ${text} 对吗`, true), show).not.toMatch(/[×÷±√≤≥≠≈∞∫∑→∂∇∗ℱℒ∈∉⊂⊆∪∩∅ℝ∀∃¬∧∨⇒⇔∴∵∠△⊥∥ⁿ^_▮]/)
    }
  })
})
