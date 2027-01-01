/**
 * 念之前先看上下文：同一个记号在不同的课里念法不一样。`\cong` 在三角形之间是「全等于」，`\oplus` 在子空间之间是「直和」、在逻辑里是「异或」。
 * 这里只把它们换成 `signs.ts` 里另起的名字（`\samefigure`、`\directsum`），还有几种要整条看的写法。
 * `about`：导师这一段说的话，说不准的时候看它在讲什么。
 */
import { chemical, isReaction, isotopes, orbitals, radixes, recurring } from './chem.js'
import { ALIASES } from './signs.js'

const IN = '((?:[^{}]|\\{(?:[^{}]|\\{[^{}]*\\})*\\})*)'
const GROUP = `\\{${IN}\\}`
const ONE = `(?:${GROUP}|(\\\\[a-zA-Z]+|[^\\s\\\\{}]))`
const make = (source: string): RegExp => new RegExp(source, 'g')
const bare = (tex: string): string => tex.replace(/\\(?:text|mathrm|textrm|mathbf|operatorname)\s*\{([^{}]*)\}/g, '$1').replace(/\\[,;:! ]|[{}\s]/g, '')

const LOGIC = /逻辑|门电路|与非|或非|异或|同或|布尔|真值表|卡诺图|触发器|取反|反相|\bNOT\b|\bNAND\b|\bNOR\b|boolean|logic gate|truth table/i
export const isLogic = (about: string): boolean => LOGIC.test(about)
export const isMatrix = (about: string): boolean => /矩阵|行列式|matrix|determinant/i.test(about)

const UNDER = make(`\\\\(?:underset|mathop)\\s*${GROUP}\\s*\\{?\\s*(\\\\(?:max|min|lim|sup|inf|limsup|liminf|argmax|argmin|sum|prod|operatorname\\*?\\s*\\{[^{}]*\\}))\\s*\\}?`)
const OVER = make(`\\\\(?:overset|stackrel)\\s*${ONE}\\s*${ONE}`)
const over = (all: string, label: string, base: string): string => {
  const [top, below] = [bare(label), base.trim()]
  if (/^\\sim$|^~$/.test(below)) return /^i\.?i\.?d\.?$/i.test(top) ? '\\iid ' : ' \\sim '
  if (/^\\(?:to|rightarrow|longrightarrow)$/.test(below)) return `\\xrightarrow{${label}}`
  if (/^=/.test(below)) return /^(?:def\.?|定义|令|记|\\triangle|\\Delta|△)$/i.test(top) ? '\\defined ' : /^[?？!！]$/.test(top) ? '\\isit ' : /[\u3400-\u9fff△]/.test(top) ? `\\xlongequal{${label}}` : '='
  if (top === '\\frown' || top === '⌢') return `\\arcof{${below}}`
  if (/^\\(?:right|left)arrow$|^\\to$/.test(top)) return `\\vec{${below}}`
  return /^\\[a-zA-Z]+$/.test(below) || below === '' ? below : `{${below}}`
}

const NEGATED: Readonly<Record<string, string>> = { Rightarrow: 'nRightarrow', implies: 'nRightarrow', to: 'nrightarrow', rightarrow: 'nrightarrow', Leftrightarrow: 'nLeftrightarrow', iff: 'nLeftrightarrow', mid: 'nmid', parallel: 'nparallel', exists: 'nexists', ni: 'notni', cong: 'ncong', supset: 'nsupseteq', supseteq: 'nsupseteq', sim: 'nsim', divides: 'nmid' }
const DEFINITE: Readonly<Record<string, readonly [string, string]>> = { succ: ['正定', 'is positive definite'], succeq: ['半正定', 'is positive semidefinite'], prec: ['负定', 'is negative definite'], preceq: ['半负定', 'is negative semidefinite'] }

/** 量子力学的左矢右矢。尖括号和竖线照原样念不出来。 */
function kets(tex: string, zh: boolean): string {
  if (!/\\r?angle|\\rang(?![a-zA-Z])/.test(tex)) return tex
  const [bra, ket] = [zh ? '\\text{左矢 }' : '\\text{bra }', zh ? '\\text{右矢 }' : '\\text{ket }']
  const part = '((?:(?!\\\\[lr]angle)[^|,])+?)'
  return tex.replace(/\\(?:vert|mid|lvert|rvert)(?![a-zA-Z])/g, '|')
    .replace(make(`\\\\langle\\s*${part}\\s*\\|\\s*${part}\\s*\\|\\s*${part}\\s*\\\\rangle`), `${bra}{$1},{$2},${ket}{$3}`)
    .replace(make(`\\\\langle\\s*${part}\\s*\\|\\s*${part}\\s*\\\\rangle`), `${bra}{$1},${ket}{$2}`)
    .replace(make(`\\|\\s*${part}\\s*\\\\rangle`), `${ket}{$1}`).replace(make(`\\\\langle\\s*${part}\\s*\\|`), `${bra}{$1}`)
}

/** `C_n^k` 是组合数，不是 C n 的 k 次方；`A_5^2` 是排列数。`\binom{n}{k}` 一样。 */
function choices(tex: string, zh: boolean, about: string): string {
  const said = (top: string, low: string, kind: string): string => (zh ? `{${top}}\\text{选}{${low}}\\text{的${kind === 'A' ? '排列' : '组合'}数，}` : `{${top}}\\text{${kind === 'A' ? 'permute' : 'choose'}}{${low}}`)
  const count = '(?:\\{\\s*([^{}]{1,6}?)\\s*\\}|([a-zA-Z\\d]))'
  const sure = /组合数|排列数|排列组合|选法|组合公式|二项式|permutation|combination|binomial/i.test(about)
  const fit = (n: string, k: string, kind: string): boolean => {
    if (/^\d+$/.test(n) && /^\d+$/.test(k)) return Number(n) >= Number(k) && (Number(n) > 2 || sure)
    return /^(?:[nmNMk\d]|\d*[nmN][+-]\d+|[nmN][+-][a-z]|2n)$/.test(n) && /^(?:[a-zA-Z\d]|[nk][+-]\d+|\d[a-z])$/.test(k) && (kind !== 'A' || sure || !/^\d$/.test(k) || /^\d+$/.test(n))
  }
  const letter = '(?<![a-zA-Z\\\\_^])(?:\\\\(?:mathrm|text|rm)\\s*\\{([CA])\\}|([CA]))'
  return tex.replace(make(`\\\\[dt]?binom\\s*${ONE}\\s*${ONE}`), (_, a?: string, b?: string, c?: string, d?: string) => said(a ?? b!, c ?? d!, 'C'))
    .replace(make(`${letter}\\s*_\\s*${count}\\s*\\^\\s*${count}`), (all, x?: string, y?: string, a?: string, b?: string, c?: string, d?: string) => (fit(a ?? b!, c ?? d!, x ?? y!) ? said(a ?? b!, c ?? d!, x ?? y!) : all))
    .replace(make(`${letter}\\s*\\^\\s*${count}\\s*_\\s*${count}`), (all, x?: string, y?: string, a?: string, b?: string, c?: string, d?: string) => (fit(c ?? d!, a ?? b!, x ?? y!) ? said(c ?? d!, a ?? b!, x ?? y!) : all))
}

/** 看两边是什么、在讲什么课，给记号换个名字。 */
function placed(tex: string, zh: boolean, about: string): string {
  const figure = /\\triangle|\\angle|(?<![a-zA-Z\\])[A-Z]{2,}/.test(tex)
  const spaces = /直和|子空间|向量空间|线性空间|direct sum|subspace/i.test(about)
  let out = tex.replace(/\\cong(?![a-zA-Z])/g, (all) => (figure || /全等/.test(about) ? '\\samefigure ' : /\\cong\s*-?[\d.]/.test(tex) ? '\\approx ' : all))
    .replace(/\\oplus(?![a-zA-Z])/g, (all) => (!isLogic(about) && (spaces || /(?:[UVWM](?:_\{?\w+\}?)?|\\math(?:bb|cal|frak)\s*\{?[A-Z]\}?)\s*\\oplus/.test(tex)) ? '\\directsum ' : all))
    .replace(/(^|[=,(，\s]|\\[a-zA-Z]+\s)\s*\\odot(?=\s*\{?[A-Z](?![a-zA-Z]))/g, (all, before: string, at: number) => (/[a-zA-Z\d)}]\s*$/.test(tex.slice(0, at + before.length).replace(/\\[a-zA-Z]+\s*$/, '')) ? all : `${before}\\circleof `))
    .replace(/(?<=[}a-zA-Z\d)]\s*)(?:\\parallel(?![a-zA-Z])|\\\|)(?=\s*[{\\]?[a-zA-Z(])/g, (all, at: number) => {
      const before = tex.slice(0, at)
      // `g_m(r_o \\parallel R_D)` 是并联，`D(P \\| Q)` 是相对于
      if (/[RZr](?:_\{?[^{}]*\}?)?\s*$/.test(before) && /^\s*(?:\\parallel|\\\|)\s*[RZr](?![a-zA-Z])/.test(tex.slice(at)) && !figure) return '\\shunt '
      if (count(before, /\(/g) > count(before, /\)/g)) return '\\against '
      return /(?:[RZrCLX](?:_\{?[^{}]*\}?)?|\))\s*$/.test(before) && /^\s*(?:\\parallel|\\\|)\s*(?:\(|\\?[RZrCLX])/.test(tex.slice(at)) && !figure ? '\\shunt ' : all
    })
    .replace(/\\perp\s*(?:\\!\s*)+\\perp/g, '\\independent ')
    .replace(/\\(succeq|preceq|succ|prec)\s*0(?![.\d])/g, (_, name: string) => `\\text{${DEFINITE[name]![zh ? 0 : 1]}}`)
  if (/独立|independent/i.test(about)) out = out.replace(/(?<=[A-Z]\}?\s*)\\perp(?=\s*\{?[A-Z](?![a-zA-Z]))/g, '\\independent ')
  if (/同或/.test(about)) out = out.replace(/\\odot(?![a-zA-Z])/g, '\\xnor ')
  if (/卷积|convol/i.test(about)) out = out.replace(/\\(?:star|ast)(?![a-zA-Z])|(?<=[a-zA-Z)\]]\s*)\*(?=\s*[a-zA-Z(\\])/g, '\\convolved ')
  if (/右移|左移|移位|位运算|bit ?shift/i.test(about)) out = out.replace(/\\gg(?![a-zA-Z])/g, zh ? '\\text{右移}' : '\\text{shifted right by}').replace(/\\ll(?![a-zA-Z])/g, zh ? '\\text{左移}' : '\\text{shifted left by}')
  // 「a ≡ b (mod n)」是同余；`\pmod{n}` 的括号不念
  if (/\\(?:pmod|pod|bmod|mod)(?![a-zA-Z])/.test(out)) out = out.replace(/\\equiv(?![a-zA-Z])/g, '\\congruent ').replace(make(`\\\\(?:pmod|pod)\\s*${ONE}`), (_, a?: string, b?: string) => `, \\bmod {${a ?? b!}}`).replace(/\\mod(?![a-zA-Z])/g, '\\bmod ')
  return out
}
const count = (text: string, what: RegExp): number => (text.match(what) ?? []).length

/** `H_0: \mu = 0`、`l: y = kx + b` 的冒号是「这一条说的是」，停一下；`3 : 4` 才是比。 */
const colons = (tex: string): string => tex.replace(/\\(?:colon|ratio)(?![a-zA-Z])|[：∶]/g, ':').replace(/:\s*=/g, ':=')
  .replace(/^(\s*[a-zA-Z]\w*\s*):(?=\s*(?:[A-Z]|\\math).*(?:\\(?:to|rightarrow|longrightarrow|hookrightarrow)(?![a-zA-Z])|→))/, '$1,')
  .replace(/^(\s*(?:H\s*_\s*\{?\w+\}?|[lCLSDΓΣ]|\\(?:alpha|beta|pi|Gamma|Sigma|ell)|[A-Z]\s*_\s*\{?\d\}?)\s*):(?!=)(?=[^:]*(?:=|\\(?:neq?|leq?|geq?|in|sim|lt|gt)(?![a-zA-Z])|[<>≠≤≥]))/, '$1,')

const LETTERED: Readonly<Record<string, readonly [string, string]>> = { if: ['如果', 'if'], otherwise: ['其他情况', 'otherwise'], else: ['其他情况', 'otherwise'], and: ['并且', 'and'], or: ['或者', 'or'], for: ['对', 'for'], 'for all': ['对所有', 'for all'], where: ['其中', 'where'], when: ['当', 'when'], 's.t.': ['满足', 'such that'], 'subject to': ['满足', 'subject to'], with: ['带有', 'with'], const: ['常数', 'constant'], constant: ['常数', 'constant'] }

const FRAC = make(`\\\\[dtc]?frac\\s*${GROUP}\\s*${GROUP}`)
const DEE = '(?:d|\\\\partial)(?![a-zA-Z])\\s*'
const POWERED = '(?:\\^\\s*(?:\\{([^{}]+)\\}|(\\w)))?\\s*'
const BELOW = make(`${DEE}(\\{?\\\\?[a-zA-Z]+\\}?(?:_\\{?\\w+\\}?)?)\\s*${POWERED}`)
const ORDERS: Readonly<Record<string, string>> = { 2: '二', 3: '三', 4: '四' }
const NTH: Readonly<Record<string, string>> = { 2: 'second', 3: 'third', 4: 'fourth' }
/** `\\frac{d^2y}{dx^2}` 是「y 对 x 的二阶导数」，不是「d 的平方 y 比 d x 的平方」；`\\frac{d}{dx}` 是「对 x 求导」。一阶的照课上念「d y 比 d x」。 */
const derivatives = (tex: string, zh: boolean): string => tex.replace(FRAC, (all, top: string, bottom: string) => {
  const head = new RegExp(`^\\s*${DEE}${POWERED}([^]*)$`).exec(top.replace(/^\s*d(?=[a-zA-Z](?![a-zA-Z]))/, 'd '))
  const low = bottom.replace(/(?<![a-zA-Z\\])d(?=[a-zA-Z](?![a-zA-Z]))/g, 'd ')
  const by = [...low.matchAll(BELOW)]
  if (!head || by.length === 0 || low.replace(BELOW, '').replace(/\\[,;:! ]/g, '').trim() !== '') return all
  const [, a, b, rest = ''] = head
  const order = a ?? b ?? '1'
  const partial = top.includes('\\partial')
  const names = by.map(([, name]) => name).join(',')
  const kind = partial ? (zh ? '偏导' : 'partial derivative') : zh ? '导' : 'derivative'
  if (rest.trim() === '') return zh ? `\\text{对}${names}\\text{求${order === '1' ? '' : `${ORDERS[order] ?? order} 阶`}${kind}，}` : `\\text{the ${order === '1' ? '' : `${NTH[order] ?? `${order}th`} `}${kind} with respect to}${names}\\text{of}`
  if (order === '1') return all
  return zh ? `{${rest}}\\text{对}{${names}}\\text{的${ORDERS[order] ?? ''}}${ORDERS[order] ? '' : order}\\text{阶${kind}数}` : `\\text{the ${NTH[order] ?? `${order}th`} ${kind} of}{${rest}}\\text{with respect to}{${names}}`
})
/** 两边都是向量的，才是点乘、叉乘。 */
const ARROWED = '\\\\(?:vec|mathbf|boldsymbol|bm|overrightarrow|hat|nabla)(?![a-zA-Z])'
const products = (tex: string): string => tex.replace(/\\nabla\s*\\cdot(?![a-zA-Z])/g, '\\divergence ').replace(/\\nabla\s*\\times(?![a-zA-Z])/g, '\\curl ').replace(/\\nabla\s*\^\s*\{?\s*2\s*\}?/g, '\\laplacian ')
  .replace(make(`(?<=${ARROWED}\\s*(?:\\{[^{}]*\\}|\\w)(?:\\s*_\\s*(?:\\{[^{}]*\\}|\\w))?\\s*)\\\\(times|cdot)(?=\\s*(?:d\\s*|\\()?${ARROWED})`), (_, name: string) => (name === 'times' ? '\\crossed ' : '\\dotted '))

/** 期望、方差：讲概率的时候，`E(X)`、`D(X)` 是它们。 */
const moments = (tex: string, about: string): string => (/(?<![a-zA-Z\\_^{])E\s*[([][^()[\]]*(?:\\mid(?![a-zA-Z])|\|)[^()[\]|]*[)\]]/.test(tex) || /期望|方差|随机变量|expected value|variance|random variable/i.test(about)
  ? tex.replace(/(?<![a-zA-Z\\_^{])E(?=\s*[([])/g, '\\expected ').replace(/(?<![a-zA-Z\\_^{])(?:D|V)(?=\s*[([]\s*[^()]*[XYZ])/g, '\\variance ') : tex)

/** 给进来的已经补好了写法（`heal.ts`）。 */
export function reworded(source: string, zh: boolean, about: string): string {
  let tex = source.replace(/\\([a-zA-Z]+)/g, (all, name: string) => (name in ALIASES ? `${ALIASES[name]} ` : all))
    .replace(/\\[bB]raket\s*\{([^{}]*)\}/g, '\\langle $1\\rangle ').replace(/\\[bB]ra\s*\{([^{}]*)\}/g, '\\langle $1|').replace(/\\[kK]et\s*\{([^{}]*)\}/g, '|$1\\rangle ').replace(/\\[sS]et\s*(\{(?:[^{}]|\{[^{}]*\})*)\}/g, '\\$1\\}')
    .replace(/\\\\\s*\[[^\]]*\]/g, '\\\\').replace(/\\m?(?:kern|skip)\s*-?[\d.]+\s*(?:mu|pt|em|ex)/g, ' ')
    .replace(/\{([^{}]*)\\(over|choose)(?![a-zA-Z])([^{}]*)\}/g, (_, top: string, name: string, low: string) => `\\${name === 'over' ? 'frac' : 'binom'}{${top}}{${low}}`)
    .replace(/\\(?:left|right)\s*\.|\\(?:left|right|middle|[bB]igg?[lrm]?)(?![a-zA-Z])/g, ' ')
    .replace(/\\(?:mathrm|text|operatorname|rm)\s*\{\s*d\s*\}/g, 'd ').replace(/\|\|([^|]+)\|\|/g, '\\|$1\\|').replace(/\/\//g, '\\parallel ')
    .replace(/\\not\s*\\([a-zA-Z]+)/g, (all, name: string) => (NEGATED[name] ? `\\${NEGATED[name]} ` : all)).replace(/\\exists\s*!/g, '\\exactlyone ')
    .replace(/\\operatorname\*?\s*\{\s*arg\s*(?:\\[,;:! ])?\s*(max|min)\s*\}|\\arg\s*(?:\\[,;:! ])?\s*\\(max|min)(?![a-zA-Z])/g, (_, a?: string, b?: string) => `\\arg${a ?? b!}`)
    .replace(/\\operatorname\*?\s*\{\s*(max|min|sup|inf|lim)\s*\}/g, '\\$1').replace(/\\mathop\s*\{\s*(\\[a-zA-Z]+)\s*\}/g, '$1')
    .replace(UNDER, (_, low: string, name: string) => `${name}_{${low}}`)
    .replace(OVER, (all, a?: string, b?: string, c?: string, d?: string) => over(all, a ?? b!, c ?? d!))
    .replace(make(`\\\\substack\\s*${GROUP}`), (_, inner: string) => `{${inner.replace(/\\\\/g, ',')}}`)
    .replace(/\\(?:widehat|overarc|wideparen)\s*\{\s*([A-Z]{2,3})\s*\}/g, (all, points: string) => (zh ? `\\arcof{${points}}` : all))
    .replace(/\\(?:mathbb|Bbb|mathrm|operatorname)\s*\{?\s*E\s*\}?(?=\s*[_[(])|\\mathbf\s*\{E\}(?=\s*[_[])/g, '\\expected ').replace(/\\(?:mathbb|mathbf|mathds)\s*\{?\s*(?:1|I)\s*\}?(?=\s*(?:_\s*(?:\{|[A-Z])|[({[]|\\\{))/g, '\\indicator ')
    .replace(/\\(?:text|mathrm)\s*\{\s*([a-zA-Z. ]+?)\s*[,:]?\s*\}/g, (all, words: string) => { const said = LETTERED[words.toLowerCase()]; return said ? `\\text{${said[zh ? 0 : 1]}}` : all })
    // 30°15′20″ 的分和秒
    .replace(/(\d\s*(?:°|\^\s*\{?\s*\\circ\s*\}?|\\degree)\s*)(\d+)\s*(?:'(?!')|\^\s*\{?\s*\\prime\s*\}?)(?:\s*(\d+)\s*'')?/g, (_, whole: string, minutes: string, seconds?: string) => `${whole}${minutes}\\text{${zh ? '分' : 'minutes'}}${seconds ? `${seconds}\\text{${zh ? '秒' : 'seconds'}}` : ''}`)
    // 带分数
    .replace(/(?<![\d.}^_{(]\s*|\\[a-zA-Z]+)(\d{1,3})\s*(?=\\[dt]?frac\s*\{\s*(\d+)\s*\}\s*\{\s*(\d+)\s*\})/g, (all, whole: string, n: string, d: string) => (Number(n) < Number(d) && Number(whole) > 0 ? `${whole}\\text{${zh ? '又' : 'and'}}` : all))
    .replace(make(`\\\\complement\\s*_\\s*${ONE}\\s*${ONE}`), (_, a?: string, b?: string, c?: string, d?: string) => (zh ? `{${c ?? d!}}\\text{在}{${a ?? b!}}\\text{里的补集}` : `\\text{the complement of}{${c ?? d!}}\\text{in}{${a ?? b!}}`))
    .replace(make(`\\\\indicator\\s*_\\s*${ONE}`), (_, a?: string, b?: string) => `\\indicator {${a ?? b!}}`)
    // 只有 `T` 的上标，不管套了什么样子
    .replace(/\^\s*\{?\s*\\(?:mathsf|mathrm|text|textsf|mathbf|mathit|rm)\s*\{\s*(T|H|\\top)\s*\}\s*\}?/g, '^{$1}')
    .replace(/\\(?:square|Box|parallelogram)\s*(?=\{?[A-Z]{3,4})/g, '\\parallelogram ').replace(/(?<![a-zA-Z\\{])(rank|tr|Var|Cov|span)(?=\s*\()/g, '\\operatorname{$1}')
    .replace(/(\d+(?:\.\d+)?)\s*‰/g, zh ? '\\text{千分之 $1}' : '$1\\text{per thousand}')
  // 英文里的单位只管念错的这几样，中文的在 `units.ts`
  if (!zh) {
    tex = tex.replace(/(?:\\[,;: ]|~|\s)*\^\s*\{?\s*\\circ\s*\}?\s*(?:\\(?:text|mathrm|rm)\s*\{\s*([CF])\s*\}|([CF])(?![a-zA-Z]))/g, (_, a?: string, b?: string) => `\\text{degrees ${(a ?? b) === 'C' ? 'Celsius' : 'Fahrenheit'}}`)
      .replace(/(?<=\d)(?:\\[,;: ]|~|\s)*(?:\\(?:text|mathrm)\s*\{\s*([kM]?)\s*\}\s*)?\\(?:Omega|text\{Ω\})(?![a-zA-Z])/g, (_, big?: string) => `\\text{${big === 'k' ? 'kilohms' : big === 'M' ? 'megohms' : 'ohms'}}`)
      .replace(/(?<=\d)(?:\\[,;: ]|~|\s)*\\mu\s*\\(?:text|mathrm)\s*\{\s*([a-zA-Z]+)\s*\}/g, (_, unit: string) => `\\text{micro ${unit}}`)
  }
  tex = moments(products(derivatives(tex, zh)), about)
  // 核反应也是「生成」
  const reaction = isReaction(tex) || (isotopes(tex, zh) !== tex && /\\(?:to|rightarrow|longrightarrow)(?![a-zA-Z])/.test(tex))
  tex = colons(placed(chemical(choices(isotopes(radixes(recurring(orbitals(kets(tex, zh), zh), zh), zh), zh), zh, about), zh), zh, about))
  if (!reaction) return tex
  return tex.replace(/\\(?:to|rightarrow|longrightarrow)(?![a-zA-Z])|→|=/g, '\\gives ').replace(/\\(?:rightleftharpoons|rightleftarrows|leftrightharpoons|leftrightarrow)(?![a-zA-Z])/g, '\\givesback ')
    .replace(/\\(?:xrightarrow|xlongequal|xrightleftharpoons)(?![a-zA-Z])/g, '\\givesunder')
}
