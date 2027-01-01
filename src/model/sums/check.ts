/**
 * 核对导师写下的算式。现成的回应、解析和推导是提前写好的，没人再看第二遍，算错了就照着念给学习者听。
 *
 * 只报有十足把握的：两边都读得出来，而且代什么数都对不上。读不出来的、可能是方程的、可能另有讲法的（模运算、布尔代数），一律不管。
 */
import { readExpr } from './read.js'
import type { Expr } from './read.js'

/** 这些地方的 = 或 + 不是普通算术。 */
export const OTHER_RULES = /\bmod\b|\\p?mod|\\bmod|同余|取余|余数|模\s*\d|进制|布尔|逻辑|异或|\bXOR\b|\bbinary\b|\bboolean\b|\bhex|\bmodulo\b|时钟|点钟|\bo'clock\b|有限域|相对论/i
/** 数后面跟着这些字，等号两边的单位可能不同：3 km = 3000 m、1 万 = 10000。 */
const UNIT = /^\s*(?:[万亿千百兆]|million\b|billion\b|thousand\b|°|℃|[a-zA-Zμ]{1,4}(?:\/|(?=[^a-zA-Z]|$)))/
export const MATH = /\$\$([^$]+)\$\$|\$(?!\s)([^$\r\n]*[^$\s])\$(?!\d)/g
const NOTHING: ReadonlyMap<string, number> = new Map()

const close = (a: number, b: number, slack: number): boolean => Math.abs(a - b) <= slack + 1e-9 * Math.max(1, Math.abs(a), Math.abs(b))
const valueOf = (expr: Expr): number => expr.at(NOTHING)

/** 写成 0.67 的数，真值可能差多少：四舍五入、截断都算对。`whole`：整数也可能是约出来的。 */
function slackOf(expr: Expr, whole: boolean): number {
  const base = valueOf(expr)
  return expr.literals.reduce((sum, { digits, scale }, index) => {
    if (digits === 0 && !(whole && expr.lone !== undefined)) return sum
    const nudge = 10 ** -digits
    const moved = expr.at(NOTHING, (at) => (at === index ? nudge : 0))
    return sum + (Number.isFinite(moved) ? Math.abs(moved - base) : nudge * scale)
  }, 0)
}

/** 这个数写尽要几位小数，写不尽按 9 位算。 */
const placesOf = (value: number): number => { let at = 0; while (at < 9 && Math.abs(value * 10 ** at - Math.round(value * 10 ** at)) > 1e-7 * Math.max(1, Math.abs(value))) at += 1; return at }
/** 差一整格就不是约出来的了：0.1 + 0.2 写成 0.4 是错的。 */
const within = (a: number, b: number, slack: number): boolean => close(a, b, slack * (1 - 1e-6))

/** 算式的值，和写着的那一个数，对不对得上。 */
function sameAs(work: Expr, result: Expr): boolean {
  const [a, b, digits] = [valueOf(work), valueOf(result), placesOf(valueOf(work))]
  const written = result.lone!.digits + (result.lone!.scale === 1 ? 0 : 2)
  // 写着的位数少：约过了。写着的位数多：算式里的数是约过的。一样多还对不上，就是算错了
  if (written < digits) return within(a, b, slackOf(result, true) + (work.exact ? 0 : slackOf(work, false)))
  return written > digits && within(a, b, slackOf(work, false))
}

export function sameNumber(left: Expr, right: Expr, about: boolean, exact: boolean): boolean {
  const [a, b] = [valueOf(left), valueOf(right)]
  if (!Number.isFinite(a) || !Number.isFinite(b) || close(a, b, 0)) return true
  if (exact) return false
  if (about) return Math.abs(a - b) <= 0.12 * Math.max(Math.abs(a), Math.abs(b))
  if (right.lone) return sameAs(left, right)
  if (left.lone) return sameAs(right, left)
  return within(a, b, slackOf(left, false) + slackOf(right, false))
}

/** 每次都一样的几组数，不挑特殊值：都是正的、互不相同。 */
const TRIES = [[0.37, 0.53, 0.71, 0.29, 0.83, 0.61, 0.47, 0.19], [1.7, 2.3, 3.1, 1.3, 4.7, 2.9, 5.3, 3.7], [0.6, 1.9, 0.23, 2.7, 1.1, 0.41, 3.3, 1.45]]
export function envs(letters: Iterable<string>): ReadonlyMap<string, number>[] {
  const names = [...new Set(letters)].sort()
  return TRIES.map((row) => new Map(names.map((name, i) => [name, row[i % row.length]! + Math.floor(i / row.length)])))
}

/** 代了几组数都不等，才算不等。有一组算不出来就不下结论。带小数的留一点余量。 */
function neverSame(left: Expr, right: Expr): boolean {
  const slack = [...left.literals, ...right.literals].some(({ digits }) => digits > 0) ? 0.02 : 1e-7
  return envs([...left.letters, ...right.letters]).every((env) => {
    const [a, b] = [left.at(env), right.at(env)]
    return Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) > slack * Math.max(1, Math.abs(a), Math.abs(b))
  })
}
/** 含字母，可是代什么都是同一个数，比如 (1-p)+p。 */
function constantOf(expr: Expr): number | undefined {
  if (expr.letters.size === 0) return undefined
  const values = envs(expr.letters).map((env) => expr.at(env))
  return values.every((value) => Number.isFinite(value) && close(value, values[0]!, 1e-7)) ? values[0] : undefined
}
const sameLetters = (a: Expr, b: Expr): boolean => a.letters.size === b.letters.size && [...a.letters].every((letter) => b.letters.has(letter))
export const numberText = (value: number): string => String(Number(value.toPrecision(6)))

/** 有不等号、箭头、函数、单位的整条不看。 */
const NOT_SUMS = /[<>≠≤≥→⇒∈,，;；|!]|\\(?:ne|neq|le|leq|ge|geq|lt|gt|to|implies|Rightarrow|rightarrow|in|equiv|pm|mp|propto|sim|quad|qquad|text|mathrm|operatorname|begin|sum|int|prod|lim|log|ln|sin|cos|tan|exp|max|min|vec|mathbf|boldsymbol|cup|cap|land|lor|oplus|binom|infty|ldots|dots|cdots|circ)(?![a-zA-Z])/
interface Side { readonly text: string; readonly expr: Expr | undefined }
interface Sides { readonly sides: readonly Side[]; readonly about: readonly boolean[] }
/** 按等号切开。`about`：这一个等号是约等于。 */
function sidesOf(tex: string): Sides | undefined {
  if (NOT_SUMS.test(tex.replace(/\{,\}/g, ',').replace(/(?<=\d),(?=\d{3}(?!\d))/g, ''))) return undefined
  const pieces = tex.split(/(\\approx(?![a-zA-Z])|≈|\\doteq(?![a-zA-Z])|=)/)
  if (pieces.length < 3) return undefined
  return {
    sides: pieces.filter((_, i) => i % 2 === 0).map((text) => ({ text: text.trim(), expr: readExpr(text) })),
    about: pieces.filter((_, i) => i % 2 === 1).map((sign) => sign !== '='),
  }
}

/** 一边是十进制，一边是它的二进制：128 = 10000000 是对的。 */
const inBits = (ten: Side, two: Side): boolean => { const bits = two.text.replace(/[\s{}]|\\[,;! ]/g, ''); return /^[01]{2,}(?:\.[01]+)?$/.test(bits) && ten.expr !== undefined && parseInt(bits.replace('.', ''), 2) / 2 ** (bits.split('.')[1]?.length ?? 0) === valueOf(ten.expr) }

/** 「.127 + 1 = .128」说的是地址最后一段，不是零点一二七：小数加上整数，得不出只有小数点后面的数。 */
const lastByte = (work: Side, result: Side): boolean => {
  if (!/^\.\d{1,3}$/.test(result.text) || !/^\.\d{1,3}\s*[-+−]\s*\d+$/.test(work.text)) return false
  const [whole, tail] = [readExpr(work.text.slice(1)), readExpr(result.text.slice(1))]
  return whole !== undefined && tail !== undefined && valueOf(whole) === valueOf(tail)
}

/** 相邻两项对不对得上。`linked`：前面已经在一路往下算了，不会是方程。 */
function wrongPair(left: Side, right: Side, about: boolean, linked: boolean, exact: boolean): string | undefined {
  if (!left.expr || !right.expr) return undefined
  const said = JSON.stringify(`${left.text} ${about ? '≈' : '='} ${right.text}`)
  if (left.expr.letters.size === 0 && right.expr.letters.size === 0) {
    // 「[1000] = 40」说的是 1000 号地址里放着 40
    if (/^\\?\[[^[\]]*\\?\]$/.test(left.text)) return undefined
    if (inBits(left, right) || inBits(right, left) || lastByte(left, right)) return undefined
    return sameNumber(left.expr, right.expr, about, exact) ? undefined : `${said} is wrong: the left side is ${numberText(valueOf(left.expr))}, the right side is ${numberText(valueOf(right.expr))}`
  }
  if (about || !neverSame(left.expr, right.expr)) return undefined
  // 「2x + 1 = 7」是方程，不是算错。只有一边代什么都是同一个数、另一边却不是它，才说得死
  const fixed = constantOf(left.expr)
  if (fixed !== undefined) return `${said} is wrong: the left side is ${numberText(fixed)} whatever the letters are`
  if (linked && left.expr.letters.size > 0 && sameLetters(left.expr, right.expr)) return `${said} does not hold: put numbers in and the two sides differ`
  return undefined
}

/** 一条算式里算错的地方。`chain`：接着上一行往下算的，第一个等号也当一路算下来的看。 */
export function wrongSums(tex: string, chain = false, exact = false): string[] {
  const read = sidesOf(tex)
  if (!read) return []
  return read.sides.slice(0, -1).flatMap((left, i) => wrongPair(left, read.sides[i + 1]!, read.about[i]!, chain || i > 0, exact) ?? [])
}

/** 算式后面跟着毫安、千欧这样的单位：1 ÷ 2000 = 0.5 毫安，数差一千倍，正好是「毫」。 */
const PREFIXED = /^\s*(?:毫|微|纳|皮|千|兆|[mμunpkMG](?:[AVWNJFHsmgL](?![a-zA-Z])|Ω|Hz|Pa))/
const sameButPrefix = (tex: string): boolean => {
  const [work, result, ...more] = tex.split('=')
  return work !== undefined && result !== undefined && !more.length && wrongSums(tex).length > 0 &&
    [-9, -6, -3, 3, 6, 9, 12].some((power) => wrongSums(`(${work}) \\times 10^{${power}} = ${result}`).length === 0)
}

/** 有普通句号或紧接单位也可能在陈述算式。只有明确的数字运算才检查裸写，绝不把方程的一截拿来单算。 */
const NUMERIC_WORK = /[-+*/×÷−^]|\\(?:times|cdot|div|frac|sqrt)/
function formulae(text: string): string[] {
  if (OTHER_RULES.test(text)) return []
  const maths = [...text.matchAll(MATH)].flatMap(found => {
    const tex = (found[1] ?? found[2])!
    if (/(?:向量|矩阵|\bvector|\bmatri)/i.test(text) && /[a-zA-Z]/.test(tex.replace(/\\(?:times|cdot|div|frac|sqrt)/g, ''))) return []
    const after = text.slice(found.index + found[0].length)
    if (!NUMERIC_WORK.test(tex) && UNIT.test(after)) return []
    if (PREFIXED.test(after) && sameButPrefix(tex)) return []
    return [tex]
  })
  const rest = text.replace(MATH, '#').replace(/`[^`]*`/g, '#')
  for (const m of rest.matchAll(/[\d.\s+\-−×÷*/=≈^％%()]+/g)) {
    const tex = m[0].trim().replace(/\.$/, '')
    if (!/^\d/.test(tex) || !/[=≈]/.test(tex) || !NUMERIC_WORK.test(tex)) continue
    const before = rest[m.index - 1] ?? '', after = rest[m.index + m[0].length] ?? ''
    // 英文句子里的独立数字也要查。连着变量、千位分隔符的残片不算。
    if (/^[^\s]/.test(m[0]) && /[A-Za-z_#\\]/.test(before) || /[^\s]$/.test(m[0]) && /[A-Za-z_#]/.test(after)) continue
    if (/\d,$/.test(rest.slice(0, m.index)) || /^,\d/.test(rest.slice(m.index + m[0].length))) continue
    maths.push(tex)
  }
  return maths
}

export function wrongIn(text: string, exact = false): string[] {
  return formulae(text).flatMap(tex => wrongSums(tex, false, exact))
}

/** 解析以唯一的纯数字计算收尾，选项又是同一单位的明确量值时，才能可靠对照答案。
 * 有换单位、多步中间量、条件比较等歧义时不猜。 */
export function wrongResult(options: readonly string[], key: string, why: string, question = ''): string[] {
  if (/不等于|不是|不正确|错误的|\b(?:not (?:equal|correct|true)|except|incorrect|false)\b/i.test(question)) return []
  if (/先算|先求|中间量|举例|例如|\b(?:first|intermediate|for example)\b/i.test(why)) return []
  const calculations = formulae(why).filter(tex => tex.includes('=') && NUMERIC_WORK.test(tex))
  if (calculations.length !== 1) return []
  const tex = calculations[0]!
  const read = sidesOf(tex)
  const result = read?.sides.at(-1)?.expr
  if (!read || read.about.some(Boolean) || !result?.lone || read.sides.some(s => !s.expr || s.expr.letters.size > 0)) return []
  const suffix = why.slice(why.lastIndexOf(tex) + tex.length).replace(/^\$+/, '').replace(/[。.!！\s]+$/, '').trim()
  const number = (option: string) => /^([-−+]?\d+(?:\.\d+)?)\s*([A-Za-zµμ℃°%％元个秒米千克]*(?:\/[a-zA-Z]+)?)$/.exec(option.replace(/\$/g, '').trim())
  const quantities = options.map(number)
  const unit = quantities[0]?.[2]
  if (unit === undefined || quantities.some(q => q?.[2] !== unit) || (suffix && suffix !== unit)) return []
  if (result.lone.scale !== 1 && unit !== '%' && unit !== '％') return []
  const value = valueOf(result) / result.lone.scale
  const matches = options.filter((_, i) => close(Number(quantities[i]![1]!.replace('−', '-')), value, 0))
  return matches.length === 1 && matches[0] !== key
    ? ['the result in "why" matches ' + JSON.stringify(matches[0]) + ', not "answer" ' + JSON.stringify(key) + '. Check the answer, units and calculation. If this is only an intermediate value, give the final result too'] : []
}

/** 只认写明目标行、基准行和倍数的线性消元。普通方程、求解后的等价方程都不推断变换。 */
function rowChange(why: string): { to: number; from: number; scale: number } | undefined {
  const numbers: Record<string, number> = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 }
  const text = why.replace(/\s|[。.]$/g, '').replace(/[一二两三四五六七八九]/g, c => String(numbers[c]))
  const zh = /^第?(\d+)行(减去?|加上?)第?(\d+)行(?:的?(\d+)倍)?$/.exec(text)
  if (zh) return { to: Number(zh[1]), from: Number(zh[3]), scale: (zh[2]!.startsWith('减') ? -1 : 1) * Number(zh[4] ?? 1) }
  const en = /^R(\d+)([-−+])(\d+)?[×*]?R(\d+)$/i.exec(text)
  return en ? { to: Number(en[1]), from: Number(en[4]), scale: (en[2] === '+' ? 1 : -1) * Number(en[3] ?? 1) } : undefined
}
function linearRow(source: string): Map<string, number> | undefined {
  const match = /^([+-]?(?:\d+)?[a-z](?:[+-](?:\d+)?[a-z])*)=([+-]?\d+)$/.exec(source.replace(/[\s&]/g, '').replace(/−/g, '-'))
  if (!match) return undefined
  const values = new Map([['rhs', Number(match[2])]])
  for (const [, sign, factor, letter] of match[1]!.matchAll(/([+-]?)(\d*)([a-z])/g)) {
    const coefficient = (sign === '-' ? -1 : 1) * Number(factor || 1)
    values.set(letter!, (values.get(letter!) ?? 0) + coefficient)
  }
  return values
}
function wrongRow(lines: readonly { readonly tex: string }[], index: number, why: string): string[] {
  const op = rowChange(why)
  if (!op || op.from === op.to || Math.min(op.from, op.to) < 1 || Math.max(op.from, op.to) > index) return []
  const to = linearRow(lines[op.to - 1]!.tex), from = linearRow(lines[op.from - 1]!.tex), result = linearRow(lines[index]!.tex)
  if (!to || !from || !result) return []
  const errors: string[] = []
  for (const key of new Set([...to.keys(), ...from.keys(), ...result.keys()])) {
    const a = to.get(key) ?? 0, b = from.get(key) ?? 0, expected = a + op.scale * b, actual = result.get(key) ?? 0
    if ([a, b, op.scale, op.scale * b, expected, actual].every(Number.isSafeInteger) && expected !== actual) {
      errors.push('row operation ' + JSON.stringify(why) + ' is wrong for ' + (key === 'rhs' ? 'the right side' : key) + ': expected ' + expected + ', got ' + actual)
    }
  }
  return errors
}

/** 推导：每一行自己核对；以等号开头的一行接着上一行的最后一项算。 */
export function wrongLines(lines: readonly { readonly tex: string; readonly why?: string | undefined }[]): string[] {
  if (lines.some(({ tex, why = '' }) => OTHER_RULES.test(tex) || OTHER_RULES.test(why))) return []
  const out: string[] = []
  let last: string | undefined
  for (const [i, { tex, why = '' }] of lines.entries()) {
    out.push(...wrongRow(lines, i, why))
    const line = tex.replace(/&/g, ' ').replace(/\\\\\s*$/, '').trim()
    // 接着上一行的，只把上一行的最后一项带过来，前面的已经核对过了
    out.push(...(line.startsWith('=') && last !== undefined ? wrongSums(`${last}${line}`, true) : wrongSums(line)))
    last = line.split('=').at(-1)?.trim() || undefined
  }
  return out
}

const ADDED = /相加|加起来|加在一起|求和|\badd(?:ing|ed)?\b|\bsum(?:ming)?\b/i
const MULTIPLIED = /相乘|乘起来|乘在一起|\bmultipl(?:y|ying|ied)\b/i
const GIVES = /(?:得到|得|等于|就是|结果是|算出来是|\bgives?|\bequals?|\bget|\bgetting|\bmakes|\bis)\s*$/i
/** 说的是另一种算法，不是这个选项的值。 */
const ELSE = /如果|假如|应该|其实|本来|正确|不是|\bif\b|\bshould\b|\bnot\b|\binstead\b/i
/** 选项是个式子，回应里说「相加得到……」却和这个式子对不上：错在回应自己，不是选项。 */
export function wrongReply(option: string, reply: string, question = ''): string[] {
  const own = readExpr(option.trim().replace(/^\$+|\$+$/g, ''))
  if (!own || own.top === '' || OTHER_RULES.test(reply)) return []
  return [...reply.matchAll(MATH)].flatMap((found) => {
    const before = reply.slice(0, found.index).split(/[。！？!?；;]|\.\s/).at(-1)!
    if (!GIVES.test(before) || before.includes('$') || ELSE.test(before)) return []
    if (!(own.top === '+' && ADDED.test(before)) && !(own.top === '*' && MULTIPLIED.test(before))) return []
    const tex = (found[1] ?? found[2])!
    const said = readExpr(tex.split(/=|\\approx|≈/)[0]!)
    if (!said || !neverSame(own, said)) return []
    let fixed = own.letters.size === 0 ? valueOf(own) : constantOf(own)
    if (fixed === undefined && said.letters.size === 0) {
      // “x=3，2+x 相加得到 5”需要先代入。没有明确、唯一赋值时不能断言数值错。
      const given = new Map<string, number>()
      for (const [, name, value] of question.matchAll(/(?:^|[\s$,，;；。:：]|已知|令|设)([a-zA-Z])\s*=\s*([+-]?\d+(?:\.\d+)?)(?=\s*(?:[$,，;；。:：!?？]|$))/g)) {
        if (given.has(name!)) return []
        given.set(name!, Number(value))
      }
      fixed = own.at(given)
      if (!Number.isFinite(fixed) || close(fixed, valueOf(said), 0)) return []
    }
    return [`it says that ${JSON.stringify(option)} comes to ${JSON.stringify(tex)}, which it does not${fixed === undefined ? '' : `: it is ${numberText(fixed)}`}`]
  })
}
