/**
 * 打字框旁边那块符号面板：有哪些符号、点一下插进去什么、光标停在哪。
 *
 * - 插进去的是直接看得懂的字：`α`、`∫`、`x²`、`√(x)`，不用会 LaTeX。导师看得懂，`loose.ts`、`typed.ts` 也认。
 * - `▮` 是空着等人写的地方。插进去的字里，第一个 `▮` 就是光标停的位置。
 */
export type SymbolGroup = 'common' | 'greek' | 'calculus' | 'sets'
export interface SymbolKey {
  /** 按键上写的。`^{…}` 是上标，`_{…}` 是下标。 */
  readonly show: string
  /** 插进去的字。不写就和 `show` 一样。 */
  readonly put?: string
  readonly name: readonly [zh: string, en: string]
  /** 打出这个英文名，也能换成它。 */
  readonly names?: string
}

const GREEK = 'α alpha|β beta|γ gamma|δ delta|ε epsilon varepsilon|η eta|θ theta|λ lambda|μ mu|ξ xi|ρ rho|σ sigma|τ tau|φ phi varphi|ψ psi|ω omega|Δ Delta|Σ Sigma|Φ Phi|Ω Omega'

export const SYMBOLS: Readonly<Record<SymbolGroup, readonly SymbolKey[]>> = {
  common: [
    { show: '×', name: ['乘', 'times'], names: 'times' },
    { show: '÷', name: ['除以', 'divided by'], names: 'div' },
    { show: '±', name: ['正负', 'plus or minus'], names: 'pm' },
    { show: '√▮', put: '√(▮)', name: ['根号', 'square root'], names: 'sqrt' },
    { show: '▮/▮', put: '(▮)/()', name: ['分数', 'fraction'], names: 'frac' },
    { show: 'x^{2}', put: '²', name: ['平方', 'squared'] },
    { show: 'x^{3}', put: '³', name: ['立方', 'cubed'] },
    { show: 'x^{n}', put: 'ⁿ', name: ['n 次方', 'to the power n'] },
    { show: 'x^{▮}', put: '^(▮)', name: ['上标', 'superscript'] },
    { show: 'x_{1}', put: '₁', name: ['下标 1', 'subscript 1'] },
    { show: 'x_{2}', put: '₂', name: ['下标 2', 'subscript 2'] },
    { show: 'x_{▮}', put: '_(▮)', name: ['下标', 'subscript'] },
    { show: '≤', name: ['小于等于', 'less than or equal to'], names: 'le leq' },
    { show: '≥', name: ['大于等于', 'greater than or equal to'], names: 'ge geq' },
    { show: '≠', name: ['不等于', 'not equal to'], names: 'ne neq' },
    { show: '≈', name: ['约等于', 'approximately equal to'], names: 'approx' },
    { show: '∞', name: ['无穷大', 'infinity'], names: 'infty' },
    { show: 'π', name: ['圆周率 pi', 'pi'], names: 'pi' },
    { show: '°', name: ['度', 'degrees'], names: 'circ' },
  ],
  greek: GREEK.split('|').map((one) => {
    const [show = '', ...names] = one.split(' ')
    return { show, name: [names[0]!, names[0]!], names: names.join(' ') }
  }),
  calculus: [
    { show: '∫', name: ['积分', 'integral'], names: 'int' },
    { show: '∫_{a}^{b}', put: '∫_(▮)^()', name: ['从 a 到 b 的积分', 'integral from a to b'] },
    { show: '∑', name: ['求和', 'sum'], names: 'sum' },
    { show: '∑_{a}^{b}', put: '∑_(▮)^()', name: ['从 a 到 b 求和', 'sum from a to b'] },
    { show: 'lim', put: 'lim(x→▮)', name: ['极限', 'limit'], names: 'lim' },
    { show: '→', name: ['趋近于', 'tends to'], names: 'to rightarrow' },
    { show: 'd/dt', put: 'd/dt ', name: ['对 t 求导', 'derivative with respect to t'] },
    { show: 'f′', put: '′', name: ['撇，导数', 'prime, derivative'], names: 'prime' },
    { show: '∂', name: ['偏导', 'partial derivative'], names: 'partial' },
    { show: '∇', name: ['梯度', 'gradient'], names: 'nabla' },
    { show: 'e^{jωt}', put: 'e^(jωt)', name: ['复指数', 'complex exponential'] },
    { show: 'δ(t)', name: ['冲激', 'unit impulse'] },
    { show: 'u(t)', name: ['阶跃', 'unit step'] },
    { show: '∗', name: ['卷积', 'convolution'], names: 'ast' },
    { show: 'ℱ', put: 'ℱ[▮]', name: ['傅里叶变换', 'Fourier transform'] },
    { show: 'ℒ', put: 'ℒ[▮]', name: ['拉普拉斯变换', 'Laplace transform'] },
  ],
  sets: [
    { show: '∈', name: ['属于', 'is in'], names: 'in' },
    { show: '∉', name: ['不属于', 'is not in'], names: 'notin' },
    { show: '⊂', name: ['真包含于', 'is a proper subset of'], names: 'subset' },
    { show: '⊆', name: ['包含于', 'is a subset of'], names: 'subseteq' },
    { show: '∪', name: ['并', 'union'], names: 'cup' },
    { show: '∩', name: ['交', 'intersection'], names: 'cap' },
    { show: '∅', name: ['空集', 'empty set'], names: 'emptyset varnothing' },
    { show: 'ℝ', name: ['实数集', 'real numbers'] },
    { show: '∀', name: ['对所有', 'for all'], names: 'forall' },
    { show: '∃', name: ['存在', 'there exists'], names: 'exists' },
    { show: '¬', name: ['非', 'not'], names: 'neg lnot' },
    { show: '∧', name: ['且', 'and'], names: 'land wedge' },
    { show: '∨', name: ['或', 'or'], names: 'lor vee' },
    { show: '⇒', name: ['推出', 'implies'], names: 'Rightarrow implies' },
    { show: '⇔', name: ['等价于', 'if and only if'], names: 'Leftrightarrow iff' },
    { show: '∴', name: ['所以', 'therefore'], names: 'therefore' },
    { show: '∵', name: ['因为', 'because'], names: 'because' },
    { show: '∠', name: ['角', 'angle'], names: 'angle' },
    { show: '△', name: ['三角形', 'triangle'], names: 'triangle' },
    { show: '⊥', name: ['垂直于', 'perpendicular to'], names: 'perp' },
    { show: '∥', name: ['平行于', 'parallel to'], names: 'parallel' },
  ],
}

/** 看课在讲什么，最用得上的那组排最前面。从上往下找，先认出来的算数；认不出来就从「常用」开始。 */
const FIRST: readonly (readonly [RegExp, SymbolGroup])[] = [
  [/信号|傅里叶|拉普拉斯|卷积|滤波|自动控制|控制(?:理论|工程|系统|原理)|微积分|高数|高等数学|数学分析|微分|积分|导数|求导|极限|级数|电磁场|signals?\b|fourier|laplace|convolution|calculus|integra|derivativ|differential|\blimits?\b/i, 'calculus'],
  [/集合|命题|离散数学|数理逻辑|谓词|图论|几何|三角形|平行|垂直|set theory|\blogic\b|discrete math|geometry|triangle/i, 'sets'],
  [/三角函数|物理|力学|量子|热学|波动|光学|电磁|电路|电工|概率|统计|正态|trigonometr|physics|mechanics|quantum|optics|circuit|probab|statistic/i, 'greek'],
]
export function groupsFor(topic: string): readonly SymbolGroup[] {
  const first = FIRST.find(([words]) => words.test(topic))?.[1] ?? 'common'
  return [first, ...(Object.keys(SYMBOLS) as SymbolGroup[]).filter((group) => group !== first)]
}

/** 选中了字再点「根号」，字就进到根号里，光标去下一个空着的括号。`caret` 从插进去的第一个字数起。 */
export function filled(put: string, chosen = ''): { readonly words: string; readonly caret: number } {
  const gap = put.indexOf('▮')
  if (gap < 0) return { words: put, caret: put.length }
  const words = put.replace('▮', chosen)
  const next = chosen ? words.indexOf('()', gap + chosen.length) : -1
  return { words, caret: chosen ? (next < 0 ? words.length : next + 1) : gap }
}

/** 括号里写完了去哪：紧跟着还有空括号就进去，没有就跳到这个括号外面。光标后面不是括号的，返回 undefined。 */
export function wayOut(text: string, at: number): number | undefined {
  const found = /^[)\]](?:[/^]\((?=\)))?/.exec(text.slice(at))
  return found ? at + found[0].length : undefined
}

const byName = new Map<string, SymbolKey>()
/** 面板上放不下、打名字也认的几个希腊字母。 */
const MORE = 'ζ zeta|ι iota|κ kappa|ν nu|χ chi|Γ Gamma|Θ Theta|Λ Lambda|Ξ Xi|Π Pi|Ψ Psi'.split('|').map((one): SymbolKey => { const [show = '', names = ''] = one.split(' '); return { show, name: [names, names], names } })
for (const key of [...Object.values(SYMBOLS).flat(), ...MORE]) for (const name of key.names?.split(' ') ?? []) byName.set(name, key)
/** 不打反斜杠也认的：希腊字母和根号。`in`、`to`、`sum` 这些是平常的英文词，要打 `\in` 才算。 */
const PLAIN = new Set([...SYMBOLS.greek, ...MORE].flatMap(({ names = '' }) => names.split(' ')).concat('pi', 'sqrt'))

/** 光标前面刚打完的是不是一个符号的英文名：`alpha`、`\int`。 */
export function namedBefore(text: string, at: number): { readonly from: number; readonly key: SymbolKey } | undefined {
  const [all, slash, name] = /(\\?)([a-zA-Z]{2,14})$/.exec(text.slice(0, at)) ?? []
  if (all === undefined || /[a-zA-Z]/.test(text[at] ?? '') || /[a-zA-Z]/.test(text[at - all.length - 1] ?? '')) return undefined
  const key = slash || PLAIN.has(name!) ? byName.get(name!) : undefined
  return key && { from: at - all.length, key }
}
