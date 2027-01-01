/**
 * 图上的标签。图里只能写普通的字，把公式换成 λ₁、x²、√(x+1) 这样的写法，不露出 $ 和反斜杠。
 * 没有现成小字符的上下标写成 `V_(CC)`、`e^(−x)`，画的时候由 `piecesOf` 拆开，真的放低、抬高。
 */
import { WORD_BARE } from './heal.js'
import { dollared } from './loose.js'

const SIGNS: Readonly<Record<string, string>> = {
  alpha: 'α', beta: 'β', gamma: 'γ', Gamma: 'Γ', delta: 'δ', Delta: 'Δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'θ', Theta: 'Θ', iota: 'ι', kappa: 'κ', lambda: 'λ', Lambda: 'Λ', mu: 'μ', nu: 'ν', xi: 'ξ', Xi: 'Ξ', pi: 'π', Pi: 'Π', rho: 'ρ', sigma: 'σ', Sigma: 'Σ', tau: 'τ', phi: 'φ', varphi: 'φ', Phi: 'Φ', chi: 'χ', psi: 'ψ', Psi: 'Ψ', omega: 'ω', Omega: 'Ω',
  times: '×', cdot: '·', div: '÷', pm: '±', mp: '∓', ast: '∗', star: '⋆', bullet: '•', oplus: '⊕', otimes: '⊗', le: '≤', leq: '≤', ge: '≥', geq: '≥', ne: '≠', neq: '≠', approx: '≈', sim: '∼', simeq: '≃', cong: '≅', equiv: '≡', propto: '∝', ll: '≪', gg: '≫', infty: '∞',
  to: '→', rightarrow: '→', longrightarrow: '→', leftarrow: '←', leftrightarrow: '↔', Rightarrow: '⇒', implies: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', iff: '⇔', mapsto: '↦', uparrow: '↑', downarrow: '↓', rightleftharpoons: '⇌',
  sum: 'Σ', prod: 'Π', int: '∫', iint: '∬', oint: '∮', partial: '∂', nabla: '∇', in: '∈', notin: '∉', subset: '⊂', subseteq: '⊆', supset: '⊃', cup: '∪', cap: '∩', setminus: '∖', emptyset: '∅', varnothing: '∅', forall: '∀', exists: '∃', neg: '¬', land: '∧', lor: '∨', therefore: '∴', because: '∵',
  ldots: '…', cdots: '…', dots: '…', circ: '∘', degree: '°', prime: '′', perp: '⊥', parallel: '∥', mid: '|', angle: '∠', triangle: '△', hbar: 'ħ', ell: 'ℓ', Re: 'Re', Im: 'Im', langle: '⟨', rangle: '⟩', lvert: '|', rvert: '|', lVert: '‖', rVert: '‖', lfloor: '⌊', rfloor: '⌋', lceil: '⌈', rceil: '⌉', quad: ' ', qquad: ' ',
}
const BOARD: Readonly<Record<string, string>> = { R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', E: '𝔼', P: 'ℙ' }
const HATS: Readonly<Record<string, string>> = { hat: '\u0302', widehat: '\u0302', bar: '\u0304', overline: '\u0304', tilde: '\u0303', dot: '\u0307', ddot: '\u0308' }
const UP: Readonly<Record<string, string>> = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻', '+': '⁺', n: 'ⁿ', T: 'ᵀ', a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', m: 'ᵐ', x: 'ˣ', t: 'ᵗ' }
const DOWN: Readonly<Record<string, string>> = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', n: 'ₙ', i: 'ᵢ', k: 'ₖ', a: 'ₐ', '=': '₌' }
const shifted = (text: string, table: Readonly<Record<string, string>>, mark: string): string => {
  const inner = text.trim()
  if (inner === '∘' || inner === '°') return '°'
  if (inner === '′') return '′'
  return Array.from(inner).every((ch) => ch in table) ? Array.from(inner, (ch) => table[ch]).join('') : `${mark}(${inner})`
}
/** 分子、分母里有加减的，写成一行要括起来，不然 (a+b)/2 会看成 a+b/2。 */
const held = (text: string): string => (/.[+\-−±/ ]/.test(text.trim()) ? `(${text.trim()})` : text.trim())

export function plainMath(text: string): string {
  let out = dollared(text)
  if (!/[$\\]/.test(out)) return out
  out = out.replace(/\$/g, '').replace(WORD_BARE, '_{$1}').replace(/\\(?:left|right|[bB]igg?[lr]?)\s*(\.)?(?![a-zA-Z])|\\(?:displaystyle|limits|nolimits)(?![a-zA-Z])/g, '').replace(/\\[dtc]frac/g, '\\frac')
    .replace(/\\not\s*(=|\\in(?![a-zA-Z]))/g, (_, sign: string) => (sign === '=' ? '≠' : '∉'))
    .replace(/\\frac\s*(\d)\s*(\d)/g, '\\frac{$1}{$2}').replace(/\\([a-zA-Z]+)/g, (all, name: string) => SIGNS[name] ?? all)
  // 从最里面的花括号往外拆
  for (let round = 0; round < 8; round += 1) {
    const next = out
      .replace(/\\([a-zA-Z]+)\s*\{([^{}])\}/g, (all, name: string, one: string) => (HATS[name] ? one + HATS[name] : name === 'mathbb' ? BOARD[one] ?? one : all))
      .replace(/\\(?:vec|hat|bar|overline|underline|tilde|dot|ddot|widehat|widetilde|overrightarrow|text|textbf|textrm|textit|mathrm|mathbf|mathbb|mathcal|mathit|mathsf|boldsymbol|bm|operatorname|boxed)\s*\{([^{}]*)\}/g, '$1')
      .replace(/\\frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, (_, over: string, under: string) => `${held(over)}/${held(under)}`)
      .replace(/\\sqrt\s*(?:\[([^\]]*)\])?\s*\{([^{}]*)\}/g, (_, root: string | undefined, of: string) => `${root ? shifted(root, UP, '^') : ''}√${Array.from(of.trim()).length > 1 && !/^\d+$/.test(of.trim()) ? `(${of.trim()})` : of.trim()}`)
      .replace(/\^\{([^{}]*)\}/g, (_, many: string) => shifted(many, UP, '^')).replace(/_\{([^{}]*)\}/g, (_, many: string) => shifted(many, DOWN, '_'))
    if (next === out) break
    out = next
  }
  return out.replace(/\^([^({\s])/g, (_, one: string) => shifted(one, UP, '^')).replace(/_([^({\s])/g, (_, one: string) => shifted(one, DOWN, '_'))
    .replace(/\\\\/g, '; ').replace(/&/g, ' ').replace(/\\(?:begin|end)\{[^{}]*\}/g, '').replace(/\\(?:[dtc]?frac|d?binom|sqrt|left|right|middle|begin|end|text\w*|math\w+|operatorname|overline|underline|displaystyle|limits|quad|qquad)(?![a-zA-Z])/g, ' ').replace(/\\([a-zA-Z]+)/g, '$1')
    .replace(/\\[,;:! ]/g, ' ').replace(/[{}\\]/g, '').replace(/ {2,}/g, ' ').trim()
}

export interface Piece { readonly text: string; readonly shift: -1 | 0 | 1 }
/** 把 `V_(CC)+x^(a)` 拆成一段段：平的、放低的、抬高的。小字里面再有上下标，就都写成一样小。 */
export function piecesOf(label: string): Piece[] {
  const out: Piece[] = []
  let flat = ''
  for (let i = 0; i < label.length; i += 1) {
    const mark = label[i]!
    if ((mark === '_' || mark === '^') && label[i + 1] === '(' && i > 0) {
      let [end, depth] = [i + 1, 0]
      for (; end < label.length; end += 1) { if (label[end] === '(') depth += 1; else if (label[end] === ')' && (depth -= 1) === 0) break }
      if (depth === 0 && end > i + 2) {
        if (flat) out.push({ text: flat, shift: 0 })
        flat = ''
        out.push({ text: label.slice(i + 2, end).replace(/[_^]\(([^()]*)\)/g, '$1'), shift: mark === '_' ? -1 : 1 })
        i = end
        continue
      }
    }
    flat += mark
  }
  if (flat) out.push({ text: flat, shift: 0 })
  return out
}
/** 小字占的地方少，量宽度时按画出来的样子算。 */
export const SMALL = 0.72
/** 折行时不能从中间断开的一块：上下标跟着前面的字走。 */
export const UNBROKEN = /[_^]\((?:[^()]|\([^()]*\))*\)|[\s\S]/gu
/** 说明文字折行的一块：在上面的基础上，数和它的单位也不拆开。 */
export const CHUNK = /[+−-]?(?:\d*\.)?\d+\s?(?:[mkμµnGMc]?m(?:[²³])?|[mkμµn]?s|kg|[mk]?N|[mkμµ]?A|[mkμµ]?V|k?Ω|[kMG]?Hz)(?![a-zA-Z])|[_^]\((?:[^()]|\([^()]*\))*\)|[\s\S]/gu
