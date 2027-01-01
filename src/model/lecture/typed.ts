/**
 * 没包进 $…$、直接打出来的式子：`x→0`、`a+b`、`tan x`、`sinx/x`。原样交给语音，记号不出声，斜线会丢。
 * 这里把它们包成公式，念法就和公式是同一套。只管念，字幕不动。
 *
 * 宁可漏掉，不可认错：`p-n 结`、`C++`、`A/B 测试`、`F-16`、日期都不动。
 */
import { isReaction } from './chem.js'
import { lowered } from './loose.js'
import { TYPED } from './signs.js'

const FUNCTION = 'arcsin|arccos|arctan|sin|cos|tan|cot|sec|csc|lim|log|ln|lg'
const GREEK: Readonly<Record<string, string>> = {
  α: 'alpha', β: 'beta', γ: 'gamma', δ: 'delta', ε: 'epsilon', ϵ: 'epsilon', ζ: 'zeta', η: 'eta', θ: 'theta', ϑ: 'theta', κ: 'kappa', λ: 'lambda', μ: 'mu', ν: 'nu', ξ: 'xi', π: 'pi', ρ: 'rho', σ: 'sigma', τ: 'tau', φ: 'phi', ϕ: 'phi', χ: 'chi', ψ: 'psi', ω: 'omega', ι: 'iota', υ: 'upsilon', ϖ: 'pi', ϱ: 'rho', ς: 'sigma', ϰ: 'kappa',
  Γ: 'Gamma', Δ: 'Delta', Θ: 'Theta', Λ: 'Lambda', Ξ: 'Xi', Π: 'Pi', Σ: 'Sigma', Φ: 'Phi', Ψ: 'Psi', Ω: 'Omega',
}
const SUBSCRIPT = /(?<=(?:^|[^a-zA-Z\d_])[dΔ]?[a-zA-Zα-ωΑ-Ω])_(?:[a-zA-Z\d]{1,6}|[a-zA-Z]+)(?![a-zA-Z\d_])/g
/** 单独一个就看得出是式子的记号，和 `signs.ts` 的是同一张表。箭头、`|` 在话里也常见，不算。 */
const DIRECT = Object.keys(TYPED).join('')
/** `e^(jωt)`、`∫_(0)^(∞)`：括号只是把上下标括在一起。`x^(i)` 是第 i 个，括号留着。 */
const GROUPED = /(?<=[a-zA-Zα-ωΑ-Ω\d)\]∫∑∏])((?:[_^]\([^()]*\))+)/g
/** `∫_0^∞`、`∑_(n=0)^(∞)` 的上下限。 */
const LIMITS = /(?<=[∫∑∏])(?:[_^](?:\([^()]*\)|[a-zA-Z\d∞]))+/g
/** `d/dt`、`dy/dx`、`∂f/∂x`。 */
const DERIVATIVE = /(?<![a-zA-Z])([d∂][a-zA-Z]?)\/([d∂][a-z])(?![a-zA-Z])/g
const braced = (text: string): string => text.replace(GROUPED, (all) => all.replace(/([_^])\(([^()]*)\)/g, (one, mark: string, inside: string) => (mark === '^' && /^[a-zA-Z]$/.test(inside) ? one : `${mark}{${inside}}`)))
const LOW = '₀₁₂₃₄₅₆₇₈₉'
const HIGH = '⁰¹²³⁴⁵⁶⁷⁸⁹'
const SMALL: Readonly<Record<string, string>> = { 'ₙ': 'n', 'ₖ': 'k', 'ᵢ': 'i', 'ⱼ': 'j', 'ₘ': 'm', 'ₓ': 'x', '₊': '+', '₋': '-', '⁻': '-', '⁺': '+', 'ⁿ': 'n', 'ₐ': 'a', 'ₑ': 'e', 'ₒ': 'o', 'ₕ': 'h', 'ₗ': 'l', 'ₚ': 'p', 'ₛ': 's', 'ₜ': 't', 'ᵣ': 'r', 'ᵤ': 'u', 'ᵥ': 'v', '₌': '=', 'ᵀ': 'T', 'ⁱ': 'i', 'ᵏ': 'k', 'ᵐ': 'm', 'ᵗ': 't', 'ˣ': 'x', 'ʸ': 'y', '⁼': '=' }

/** 直接打出来的 θ、∞、√、x₁ 换成公式里的写法。 */
export const asTex = (text: string): string => braced(text).replace(/[\u{1d400}-\u{1d7ff}ℍℙℱℒℋℳℬℰℛℎℐℌℨℭ]/gu, (ch) => ch.normalize('NFKC'))
  .replace(/[½⅓⅔¼¾⅕⅙⅛]/g, (ch) => { const [top, low] = ch.normalize('NFKC').split('\u2044'); return `\\frac{${top}}{${low}}` })
  .replace(/([∛∜])\s*(\d+(?:\.\d+)?|[a-zA-Zα-ω]|\([^()]*\))/g, (_, root: string, of: string) => `\\sqrt[${root === '∛' ? 3 : 4}]{${of.replace(/^\((.*)\)$/, '$1')}}`)
  .replace(/√\s*(\d+(?:\.\d+)?|[a-zA-Zα-ω]|\([^()]*\))/g, (_, of: string) => `\\sqrt{${of.replace(/^\((.*)\)$/, '$1')}}`)
  .replace(/[₀-₉ₙₖᵢⱼₘₓ₊₋ₐₑₒₕₗₚₛₜᵣᵤᵥ₌]+/g, (all) => `_{${Array.from(all, (ch) => SMALL[ch] ?? LOW.indexOf(ch)).join('')}}`)
  .replace(/[⁰¹²³⁴-⁹⁻⁺ⁿᵀⁱᵏᵐᵗˣʸ⁼]+/g, (all) => `^{${Array.from(all, (ch) => SMALL[ch] ?? HIGH.indexOf(ch)).join('')}}`)
  .replace(/″/g, "''").replace(/′/g, "'").replace(/\.{2,}|…+|⋯/g, '\\cdots ')
  .replace(/[α-ωϑϕϵϖϱϰΓΔΘΛΞΠΣΦΨΩ](?![\u0302-\u0308])/g, (ch) => (GREEK[ch] ? `\\${GREEK[ch]} ` : ch))
  .replace(DERIVATIVE, '\\frac{$1}{$2}')
  .replace(new RegExp(`[${DIRECT}]`, 'gu'), (ch) => `${TYPED[ch]} `)

const CHARS = 'a-zA-Zα-ωϑϕϵΓΔΘΛΞΠΣΦΨΩ\\d₀-₉ₙₖᵢⱼₘₓ₊₋ₐₑₒₕₗₚₛₜᵣᵤᵥ₌⁰¹²³⁴-⁹⁻⁺ⁿᵀⁱᵏᵐᵗˣʸ⁼\u0302-\u0305\u0307\u0308½⅓⅔¼¾⅕⅙⅛'
/** 能打头的、只能夹在中间的。`↑`、`↓` 跟在后面，`|` 要成对。 */
const HEADS = '∞√∛∜∠△∂∫∬∭∮∯∑∏∇∀∃∄¬∅ℏℓℵℝℕℤℚℂ𝔼⊙▱⌊⌈‖⟨∴∵'
const MIDDLE = `[${CHARS}${DIRECT}√∛∜()|+\\-−×÷·*/=<>≤≥≠≈→^_.…⋯'′″ ]`
/** 后面还连着算式的感叹号是阶乘：`n!/(n-k)!`、`2!，`。一句话末尾的不是。 */
export const FACTORIAL = '(?<=[\\w)])!(?=\\s*[+\\-−*·×÷/=<>≤≥≈)(^，、；,]|\\s*(?:等于|[乘除]以?|[加减]))'
const RUN = new RegExp(`[${CHARS}${HEADS}(|−-](?:${MIDDLE}|${FACTORIAL}|(?<=[_^])\\{[^{}]*\\})*`, 'gu')
const SURE = new RegExp(`[+×÷*=<>≤≥≠≈→√∛∜α-ωϑϕϵΓΔΘΛΞΠΣΦΨΩ₀-₉ₙₖᵢⱼₘₓ⁻½⅓⅔¼¾⅕⅙⅛${DIRECT}]|[a-zA-Zα-ω)][′″]|^\\|[^|]+\\|$`, 'u')
const CALLS = new RegExp(`(?<![a-zA-Z])(?:${FUNCTION})(?=\\s*(?:\\(|[a-zA-Zα-ω\\d²³⁻])|[₀-₉])`)
/** `sinx`、`sinθ`、`tan 2x`。后面再连着两个字母的是单词：`since`、`tank`。 */
const NAMED = new RegExp(`(?<![a-zA-Z])(${FUNCTION})(?=[a-zA-Z]?(?![a-zA-Z]))`, 'g')
/** 末尾光一个运算符号，或者连着两个：`A+`、`C++`、`a--b`。 */
const BROKEN = /[+\-−×÷·⋅*/=<>≤≥≠≈±→]\s*$|[+*/=<>→]\s*[+*/=<>→]|--/
/** 两个字母的单词和缩写，还有基因型 `Pp`、`pp`（念大小写的事归 `cases.ts`）。 */
const PLAIN = /^(?:if|is|in|to|or|of|an|as|at|be|by|do|go|he|it|me|my|no|on|so|up|us|we|ph|ip|ok|ai|id|pc|tv|vs|ph|(.)\1)$/i
const CODES = /^(?:p-n|n-p|a-z|[A-Z]-[A-Z\d]+|[a-z]-\d{2,})$/

/** 一段连着的字母、数、记号，是不是式子。 */
function isMath(written: string): boolean {
  const run = written.replace(/[_^]\{[^{}]*\}/g, '')
  const scripts = [...run.match(LIMITS) ?? [], ...run.match(GROUPED) ?? []].join(' ')
  if (/[a-zA-Z]{4}/.test(scripts.replace(NAMED, ' '))) return false
  const bare = run.replace(LIMITS, ' ').replace(GROUPED, ' ').replace(SUBSCRIPT, '')
  if (bare.includes('_')) return false
  const words = bare.replace(NAMED, ' ').match(/[a-zA-Z]+/g) ?? []
  // 有单词的不是：`x-ray`。几个字母连着的，只认 dx、几何里的 AB 和 ABC、`F=ma` 这样两个字母相乘的
  const product = /[=+₀-₉²³]/.test(run)
  if (words.some((word) => word.length > 1 && !/^d[a-z]$/.test(word) && !(/^[A-Z]{2,3}$/.test(word) && /[∠△⊥∥]/.test(run)) && !(product && word.length === 2 && !PLAIN.test(word)))) return false
  // 颜文字 `(⊙﹏⊙)`、`(≧∇≦)` 不是式子；单独一个 `≤` 是
  if (!/[\p{L}\p{N}]/u.test(run) && run.length > 1) return false
  if (run === '⊙' || BROKEN.test(run) || CODES.test(run)) return false
  if (scripts || run.includes('!') || run.search(DERIVATIVE) >= 0 || /[a-zA-Z)][′″ⁿₙₖᵢⱼₘₓ]/.test(run)) return true
  if (CALLS.test(run) || SURE.test(run) || run.includes('_') || /^[-−](?:[a-z]|\d*[xy])$|^−\d+(?:\.\d+)?$|(?<![a-zA-Z])[a-zA-Z\d)]\s*·\s*[a-zA-Z\d(](?![a-zA-Z])/.test(run)) return true
  // 减号也是连字符。`x-1`、`1-p`、`a - b` 是减，两头都是数的可能是范围
  return /[a-z)]\s*[-−]\s*[a-z\d(]|\d\s*[-−]\s*[a-z(]|[a-zA-Z)] [-−] [a-zA-Z\d(]/.test(run)
}

const count = (text: string, ch: string): number => text.split(ch).length - 1
/** 两边多出来的括号和空格不算在式子里。 */
function trimmed(run: string): readonly [string, string, string] {
  let [head, body, tail] = ['', run, '']
  while (/^[(\s]/.test(body) && (!body.startsWith('(') || count(body, '(') > count(body, ')'))) { head += body[0]; body = body.slice(1) }
  while (/[)\s.]$/.test(body) && (!body.endsWith(')') || count(body, ')') > count(body, '('))) { tail = body.slice(-1) + tail; body = body.slice(0, -1) }
  return [head, body, tail]
}

/** 有的记号代表的是一个词，念那个词。「2∗3」的星是乘。 */
const SAID: Readonly<Record<string, string>> = { 'ℱ': '傅里叶变换', 'ℒ': '拉普拉斯变换', '∗': '卷积' }
const inWords = (text: string): string => (/[ℱℒ∗]/.test(text) ? text.replace(/(?<=\d\s*)∗(?=\s*\d)/g, '×').replace(/([ℱℒ])\s*\[([^[\]]*)\]/g, '$1 $2 ').replace(/\s*([ℱℒ∗])\s*/g, (_, sign: string) => ` ${SAID[sign]} `) : text)

/** 讲单词的：「词尾 -ar 换成 -o」，横线不是负号。 */
const ENDINGS = /词尾|词缀|后缀|前缀|词根|变位|\b(?:suffix|prefix|(?:verb|noun|word) ending)/i
/** 把话里的式子包成 $…$。给进来的话里不能已经有 $。 */
export const typedMath = (text: string): string => inWords(text).replace(RUN, (run) => {
  const [head, body, tail] = trimmed(run)
  if (/^-[a-z]$/.test(body) && ENDINGS.test(text)) return run
  if (!isMath(body) && !(/[₀-₉]/.test(body) && isReaction(asTex(body)))) return run
  const tex = asTex(lowered(body).replace(/lim\s*\(([^()]*→[^()]*)\)/g, 'lim_{$1}').replace(NAMED, '\\$1 '))
  return `${head}$${tex.trim()}$${tail}`
})

/** 中文的声音念不准这些英文单词，换成课上念的字。要等大写小写说完（`cases.ts`）再换。 */
const IN_CHINESE: Readonly<Record<string, string>> = {
  'arc hyperbolic sine': '反双曲正弦', 'arc hyperbolic cosine': '反双曲余弦', 'arc hyperbolic tangent': '反双曲正切', 'hyperbolic sine': '双曲正弦', 'hyperbolic cosine': '双曲余弦', 'hyperbolic tangent': '双曲正切', 'hyperbolic cotangent': '双曲余切', 'arc cotangent': '反余切', 'arc sine': '反正弦', 'arc cosine': '反余弦', 'arc tangent': '反正切', sine: '正弦', cosine: '余弦', tangent: '正切', cotangent: '余切', secant: '正割', cosecant: '余割',
  alpha: '阿尔法', beta: '贝塔', gamma: '伽马', delta: '德尔塔', epsilon: '艾普西隆', zeta: '泽塔', eta: '伊塔', theta: '西塔', iota: '约塔', kappa: '卡帕', lambda: '兰姆达', mu: '缪', nu: '纽', xi: '克西', rho: '柔',
  sigma: '西格玛', tau: '陶', upsilon: '宇普西隆', phi: '斐', chi: '凯', psi: '普赛', omega: '欧米伽',
}
const WORDS = new RegExp(`(?<![a-zA-Z\\d_.-])(${Object.keys(IN_CHINESE).join('|')})(?![a-zA-Z\\d_.-]|\\s*(?:版|测试|通道|阶段|用户))`, 'gi')
export const inChinese = (text: string): string => text.replace(WORDS, (word) => IN_CHINESE[word.toLowerCase()]!).replace(/(?<=[\u3400-\u9fff]) (?=[\u3400-\u9fff])/g, '')
