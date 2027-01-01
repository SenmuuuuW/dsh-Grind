/** 念公式时一小块一小块怎么措辞：几次方、区间、绝对值还是模、箭头上写的条件、矩阵的行。`aloud.ts` 用。 */
import { isLogic, isMatrix } from './reword.js'
import { INTEGRALS, LIMITS, RELATIONS, SUMS, type Pair } from './signs.js'

export type Kind = 'num' | 'ratio' | 'var' | 'sign' | 'op' | 'rel' | 'comma' | 'group' | 'square' | 'big' | 'func' | 'text' | 'dots'
/** `tail`：要等后面的念完才说的，像「的极限」。`open`、`shut`：两边是什么括号。`fence`：`‖x‖` 这类，里面的。`within`：带次方的括号，里面原来有什么。 */
export interface Item { readonly kind: Kind; readonly say: string; readonly items?: readonly Item[]; readonly tail?: string; readonly open?: string; readonly shut?: string; readonly fence?: string; readonly within?: readonly Item[] }

export const isCapital = (say: string): boolean => /^[A-Z]$/.test(say)

/** 里面有加减、等号这些，单念会和外面混在一起。 */
export const mixed = (items: readonly Item[]): boolean => items.some(({ kind }, i) => kind === 'op' || kind === 'ratio' || kind === 'rel' || kind === 'big' || (kind === 'sign' && i > 0 && items[i - 1]!.kind !== 'comma'))
/** 单独一个数、一个字母（可以带负号）。 */
export const simple = (items: readonly Item[]): boolean => (items[0]?.kind === 'sign' ? items.length === 2 : items.length <= 1) && !items.some((one) => mixed(one.items ?? []))
/** `f(x)`、`f'(x)`：括号里的是自变量。 */
export const callable = (item: Item | undefined): boolean => item?.kind === 'var' || item?.kind === 'func' || / prime$/.test(item?.say ?? '')

/** 里面有「给定」的那一竖。 */
export const given = (items: readonly Item[]): boolean => items.some(({ kind, say }) => kind === 'comma' && /给定|given/.test(say))
/** 里面有一个分数，听不出括号管到哪。`(1/2)^2` 听得懂，不用说。 */
export const heavy = (items: readonly Item[]): boolean => items.some(({ say }) => /分之|除以| 比 | 比偏|分子是| over | by /.test(say) && !/^(?:\d+ 分之 \d+|\d+ over \d+)$/.test(say))
/** `n(n-1)`、`np(1-p)` 是相乘，`f(x+1)`、`x(t-1)` 是函数。 */
export const multiplied = (before: Item | undefined, inside: readonly Item[]): boolean => {
  const letter = /^([a-z]|pi|lambda|alpha|beta|mu|rho|omega|派)(?: .*)?$/.exec(before?.say ?? '')?.[1]
  if (before?.kind === 'text' && /(?:次方|平方|立方)$/.test(before.say)) return true
  if (!letter || !inside.some(({ kind }, i) => kind === 'sign' && i > 0) || inside.some(({ kind }) => kind === 'rel' || kind === 'comma')) return false
  return /^(?:[abckmnpqr]|pi|派|lambda|alpha|beta|mu|rho|omega)$/.test(letter) || inside.some(({ say }) => say === letter)
}
/** `2(x + 1)`、`\frac13(-3)`：中间省掉的是乘号。字母后面的说不准，可能是函数。 */
export const times = (item: Item | undefined): boolean => item?.kind === 'num' || item?.kind === 'ratio' || item?.kind === 'group' || (item?.kind === 'text' && (item.open === 'root' || /^(?:\S+ 分之 \S+|[^，,]+ (?:除以|over) [^，,]+)$/.test(item.say)))
/** 括号前面省掉的「乘」要说出来：`4.5(x-2)^2`、`a(x-h)^2`、`\frac13(-3)`。向量 `(3,2)+(-1,4)` 两头停一下，不然听成 2 加负 1。 */
export function joined({ kind, open, items: inside = [], within = [] }: Item, before: Item | undefined, next: Item | undefined, say: string, zh: boolean): string {
  // `P(B|A)P(A)`、`\sqrt n\|x\|`
  if (zh && ((before?.kind === 'group' && given(before.items ?? []) && kind === 'var') || (/ 的(?:长度| ?\S* ?范数)$/.test(say) && times(before)))) return `，乘 ${say}`
  if (open !== '(' || given(inside) || /乘|times|quantity|mod|模/.test(say.slice(0, 14))) return say
  const listed = inside.some((one) => one.kind === 'comma')
  if (kind === 'group' && listed && (!before || /^(?:rel|sign|op)$/.test(before.kind))) {
    const beside = (one: Item | undefined): string => (one?.kind === 'sign' || one?.kind === 'op' ? (zh ? '，' : ',') : '')
    return `${beside(before)}${zh || !beside(before) ? '' : ' '}${say}${beside(next)}`
  }
  if (kind === 'group' ? !times(before) || (listed && before!.kind === 'group') : !(kind === 'text' && /整体|, all /.test(say) && (times(before) || multiplied(before, within)))) return say
  return zh ? `${kind === 'text' ? '，' : ''}乘 ${say}` : `times ${say}`
}

/** 「2t」念「二 t」。写成 2 t，配音会当成两吨。 */
export function inChinese(value: string): string {
  const [whole = '', part] = value.split('.')
  if (whole.length > 2) return value
  const one = (ch: string): string => '零一二三四五六七八九'[Number(ch)]!
  const [tens, ones] = whole.length === 2 ? [whole[0]!, whole[1]!] : ['', whole]
  const head = tens ? `${tens === '1' ? '' : one(tens)}十${ones === '0' ? '' : one(ones)}` : one(ones)
  return part === undefined ? head : `${head}点${Array.from(part, one).join('')}`
}

export const tidy = (text: string): string => text.replace(/\s+/g, ' ').replace(/\s*([，；、。？！])\s*/g, '$1').replace(/ (?=[,;:])/g, '')
  .replace(/，+(?=[，；。？！])/g, '').replace(/,(?=,)/g, '').replace(/(\d) %/g, '$1%').replace(/([\u3400-\u9fff]) (?=[\u3400-\u9fff])/g, '$1').replace(/^，|，(?=的)/g, '').trim()

interface Around { readonly zh: boolean; readonly about: string; readonly next: string | undefined; readonly read: (tex: string) => string }
/** `say` 的 `high` 次方。转置、逆、几阶导数这些写在上标里，都不是次方。 */
export function powerOf(base: Item, say: string, high: string, { zh, about, next, read }: Around): string {
  const as = (chinese: string, english: string): string => (zh ? `${say}${chinese}` : `${say} ${english}`)
  const letters = base.kind === 'group' && (/转置|transpose/.test(base.say) || /^[A-Z]( [A-Z])+$/.test(base.say))
  const matrix = letters || (isCapital(base.say) && (isMatrix(about) || /[ABCMPQUXW]/.test(base.say)))
  const all = base.kind === 'group' && (base.items?.length ?? 0) > 1 ? '，整体' : ' '
  if (high === '\\circ' || high === '\\degree') return high === '\\circ' && /^(?:[A-Z]|delta [A-Z])$/.test(base.say) ? as(' 标准', 'standard') : as(' 度', 'degrees')
  if (/^(?:\\ominus|⊖)$/.test(high)) return as(' 标准', 'standard')
  // 统计里 `p^T(1-p)^{n-T}` 的 T 是统计量，真是 T 次方
  const count = !matrix && /统计量|样本|似然|概率|分布|statistic|likelihood/i.test(about) && !/矩阵|向量|转置|matri|vector/i.test(about)
  if (/^(?:\\top|\\intercal)$/.test(high) || (high === 'T' && !count && base.kind !== 'num' && base.say !== 'e')) return as(`${all}的转置`, 'transpose')
  if (/^(?:\*|\\ast|\\star)$/.test(high)) return as(' 星', 'star')
  if (/^\\dag/.test(high) || (high === 'H' && matrix)) return as(`${all}的共轭转置`, 'conjugate transpose')
  if (high === '\\complement' || (/^[cC]$/.test(high) && isCapital(base.say))) return as(' 的补集', 'complement')
  if (/^\\(?:perp|bot)$/.test(high)) return as(' 的正交补', 'perp')
  if (high === '\\pm') return as(' 正负', 'plus or minus')
  const layer = /^[([](.+)[)\]]$/.exec(high)?.[1]
  if (layer) {
    const which = read(layer)
    const network = /网络|层|样本|迭代|训练|layer|sample|iterat|network/i.test(about)
    return /^(?:[fghyuvFGH]|phi|varphi|psi|u [a-z])$/.test(base.say) && !network && high.startsWith('(') && /^(?:[nkm]|\d|[nkm] [加减plusmin]+ \d)$/.test(which) ? as(` 的 ${which} 阶导数`, `${which}th derivative`) : as(` 上标 ${which}`, `superscript ${which}`)
  }
  if (/^(\d+ )?(正|负|positive|negative)$/.test(high)) return `${say} ${high}`
  const inverse = high === '负 1' || high === 'negative 1'
  if (base.kind === 'func') return inverse ? `arc ${say}` : zh ? `${say} 的 ${high} 次方`.replace(' 的 2 次方', ' 平方') : `${say} ${high === '2' ? 'squared' : `to the power of ${high}`}`
  if (inverse && matrix) return as(`${all}的逆`, 'inverse')
  if (inverse && /^(?:[fghF]|phi|varphi)$/.test(base.say) && next === '(') return as(' 的反函数', 'inverse')
  if (base.fence === 'space' || (base.say === 'R' && /^[nm]$/.test(high))) return `${say} ${high}`
  if (/^[A-Z]$/.test(high) && zh && /^\\?[A-Z]$/.test(high) && /集合|幂集/.test(about) && base.say === '2') return `${high} 的幂集`
  const whole = base.kind === 'group' && (!simple(base.items ?? []) || heavy(base.items ?? []))
  if (zh) return `${say}${whole ? '，整体' : ' '}的${{ 2: '平方', 3: '立方' }[high] ?? ` ${high} 次方`}${whole ? '，' : ''}`
  return `${say}${whole ? ', all' : ''} ${{ 2: 'squared', 3: 'cubed' }[high] ?? `to the power of ${high}`}${whole ? ',' : ''}`
}

/** 一对竖线：数是绝对值，向量和复数是模，矩阵是行列式，集合是有几个元素。 */
export function sizeOf(inner: string, items: readonly Item[], first: string, tokens: readonly string[], zh: boolean, about: string): string {
  const of = `${inner}${mixed(items) ? '，整体' : ''}`
  if (isCapital(inner) && isMatrix(about)) return zh ? `${of} 的行列式` : `the determinant of ${inner}`
  if (/^[A-Z]( [交并] [A-Z])*$/.test(inner) && /集合|元素|子集|cardinal|\bsets?\b/i.test(about)) return zh ? `${of} 的元素个数` : `the size of ${inner}`
  if (/^[A-Z] [A-Z]$/.test(inner)) return zh ? `${of} 的长度` : `the length of ${inner}`
  if (/^\\(?:vec|mathbf|boldsymbol|bm|overrightarrow|[pP]si|varphi)$/.test(first) || (/^(?:z|w)( |$)/.test(inner) && /复数|复平面|虚|复变|complex/i.test(`${about}${/bi|\\bar/.test(tokens.join('')) ? '复数' : ''}`))) return zh ? `${of} 的模` : `the magnitude of ${inner}`
  return zh ? `${of} 的绝对值` : `the absolute value of ${inner}`
}

/** `(0, 1]` 是区间，`(0, 1)` 有时是点的坐标：看它跟在什么后面。 */
export function intervalOf({ kind, items = [], open, shut, say }: Item, before: Item | undefined, zh: boolean, about: string): string | undefined {
  if ((kind !== 'group' && kind !== 'square') || open === '\\{' || items.filter((one) => one.kind === 'comma').length !== 1 || given(items)) return undefined
  const uneven = open === '(' ? shut === ']' : open === '[' && shut === ')'
  const placed = /^(不?属于|包含于|(not )?in|inside|并|交|union|intersect)$/.test(before?.say ?? '')
  if (!(uneven || placed || (!callable(before) && (/无穷大|infinity/.test(say) || /区间|interval/i.test(about) && (before === undefined || before.kind === 'rel' || before.kind === 'text'))))) return undefined
  const [low, high] = say.split(zh ? '，' : ', ')
  const both = `${open}${shut}`
  if (!zh) return `the ${both === '[]' ? 'closed ' : both === '()' ? 'open ' : ''}interval from ${low} to ${high}${both === '(]' ? ', including the right end' : both === '[)' ? ', including the left end' : ''}`
  return `${low} 到 ${high} 的${{ '[]': '闭', '()': '开', '(]': '左开右闭', '[)': '左闭右开' }[both] ?? ''}区间`
}

/** 箭头上面写着字的是什么意思。`raw`：上面原样写的，`label`：念出来的。 */
export function arrowOf(token: string, raw: string, label: string, zh: boolean): string {
  const is = (chinese: string, english: string): string => (zh ? chinese : english)
  if (token === '\\givesunder') {
    const heat = /^(?:\\Delta|\\triangle|△)$/.test(raw)
    // 前面停一下：「O 2 生成」连着念听不清
    if (label === '') return is('，生成', 'gives')
    if (heat) return is('，加热生成', 'on heating gives')
    return is(/^[\u3400-\u9fff、]{1,6}$/.test(label) && !/剂|酶/.test(label) ? `，${label}生成` : `，在 ${label} 条件下生成`, `with ${label}, gives`)
  }
  if (/equal$/.test(token)) return is(label ? `，${label}，等于` : '等于', label ? `, by ${label}, equals` : 'equals')
  if (/^(?:P|p|Pr)$/.test(raw)) return is('依概率收敛到', 'converges in probability to')
  if (/^(?:d|D|L|dist\.?)$/.test(raw)) return is('依分布收敛到', 'converges in distribution to')
  if (/^a\.?[se]\.?$/.test(raw)) return is('几乎处处收敛到', 'converges almost surely to')
  if (/^(?:L\^2|m\.?s\.?)$/.test(raw)) return is('均方收敛到', 'converges in mean square to')
  if (/Rightarrow$/.test(token)) return is(label ? `，由 ${label}，所以` : '所以', label ? `, by ${label}, so` : 'so')
  const back = /left/i.test(token) && !/right/i.test(token)
  return is(label ? `，经过 ${label}，${back ? '反过来' : '变成'}` : back ? '变成' : '到', label ? `, through ${label}, ${back ? 'comes from' : 'becomes'}` : 'to')
}

/** 一行一行怎么连：矩阵报第几行，分段函数说「当…时」。 */
export function rowsOf(name: string, rows: readonly (readonly string[])[], zh: boolean, tokens: readonly string[]): string {
  const more = zh ? '等等' : 'and so on'
  const filled = rows.filter((row) => row.length > 0)
  const cases = /cases/.test(name) || (name === 'array' && /\\(?:\{|lbrace)$/.test(tokens[tokens.indexOf('\\begin') - 1] ?? ''))
  if (cases) return filled.map(([value, when]) => (when === undefined ? value : `${value!.replace(/[，,]$/, '')}${zh ? '，' : ', '}${zh ? (/当|如果|其他|否则|时$|[\u3400-\u9fff]{4}/.test(when) && !/等于|属于|小于|大于/.test(when) ? when : /^(?:当|如果)/.test(when) ? when : `当 ${when} 时`) : /^(?:if|when|otherwise|for)/.test(when) ? when : `when ${when}`}`)).join(zh ? '；' : '; ')
  if (!/matrix|array/.test(name)) return filled.map((row) => row.join(' ')).join(zh ? '；' : '; ')
  // 整行都是省略号的，说一声就行
  const cells = filled.map((row) => (row.every((cell) => cell === more) ? [zh ? '中间省略' : 'and so on'] : row.map((cell) => (cell === more ? (zh ? '一直到' : 'up to') : cell))))
  if (filled.every((row) => row.length === 1)) return cells.map(([cell]) => cell).join(zh ? '，' : ', ')
  const said = cells.map((row, i) => (row.length === 1 && /省略|and so on/.test(row[0]!) ? row[0]! : zh ? `第 ${i === rows.length - 1 && cells.some((one) => /省略/.test(one[0]!)) ? '最后一' : i + 1} 行 ${row.join('、')}` : `row ${i + 1}: ${row.join(', ')}`)).join(zh ? '，' : '; ')
    .replace(/一直到、/g, '一直到 ').replace(/第 最后一 行/g, '最后一行').replace(/up to, /g, 'up to ')
  return /^[vV]matrix/.test(name) ? (zh ? `行列式，${said}，` : `the determinant with ${said},`) : said
}

/** 求和、连乘、积分、极限：先说范围。 */
export function bigOf(token: string, low: string, high: string, zh: boolean): { say: string; tail?: string } {
  if (token in LIMITS) {
    const near = low.replace(zh ? / (?:到|趋近于) ?/ : / to /, zh ? ' 趋近于 ' : ' approaches ')
    const name = LIMITS[token]![zh ? 0 : 1]
    return { say: zh ? near ? `当 ${near} 时，` : '' : `${name}${near ? ` as ${near}` : ''} of`, ...(zh ? { tail: `的${name} ` } : {}) }
  }
  if (token in SUMS) {
    const name = SUMS[token]![zh ? 0 : 1]
    const ranged = high !== '' || /等于|equals/.test(low)
    if (zh) return { say: !low ? name : ranged ? `${name}，${high ? low.replace(' 等于 ', ' 从 ') : low}${high ? ` 到 ${high}` : ''}，` : `对 ${low} ${name}，` }
    return { say: `${name}${low ? `${ranged ? ' from' : ' over'} ${low}${high ? ` to ${high}` : ''}` : ''} of` }
  }
  const [plain, over] = INTEGRALS[token]!
  if (!low) return { say: zh ? plain[0] : `${plain[1]} of` }
  if (!high) return { say: zh ? `${over[0].replace('#', low)}，` : `${over[1].replace('#', low)} of` }
  return { say: zh ? `从 ${low} 到 ${high} ${plain[0]}，` : `${plain[1]} from ${low} to ${high} of` }
}

/** 头上盖着一横、一个尖的，见 `aloud.ts` 的 `capped`。 */
export function coverOf(say: string, items: readonly Item[], cap: string, token: string, written: string, zh: boolean, about: string): string {
  const line = /^\\(?:overline|bar)$/.test(token)
  const logic = line && (isLogic(about) || /\\overline\{(?:[A-Z]{2,}|[A-Z][+\\][^{}]*)\}=[^=]*\\(?:overline|bar)/.test(written))
  const whole = mixed(items) || / 的/.test(say)
  if (say === '' || (items.length > 1 && !whole && !logic && !(line && /事件|集合|概率|补集/.test(about)))) return say
  const many = whole || items.length > 1
  if (logic) return !many ? (zh ? `${say} 非` : `not ${say}`) : zh ? `${say}，整体取非，` : `not, all of ${say},`
  if (line && many && /[并交] |事件|补集|union|intersect/.test(say + about)) return zh ? `${say}，整体的补集，` : `the complement of ${say},`
  return !many ? `${say} ${cap}` : zh ? `${say}，整体${cap}，` : `${say}, all under the ${cap},`
}

/** 「A 的行列式」「X 和 Y 的协方差」「给定 T 时 X 的条件期望」。`inner`：量的是什么。 */
export function measureOf(inner: string, items: readonly Item[], name: Pair, zh: boolean): string {
  const inside = items.length === 1 ? items[0]!.items ?? [] : items
  const whole = items.length === 1 && items[0]!.open !== undefined && mixed(inside)
  const both = inside.filter((one) => one.kind === 'comma').length === 1 && !whole
  const [of, on] = inner.split(/，给定 | given /)
  if (on !== undefined && given(inside)) return zh ? `给定 ${on} 时 ${of}${whole ? '，' : ' '}的条件${name[0]}` : `${name[1].replace('the ', 'the conditional ')} ${of} given ${on}`
  if (zh) return `${both ? inner.replace('，', ' 和 ') : inner}${whole ? '，整体' : ' '}${/^张成/.test(name[0]) ? '' : '的'}${name[0]}`
  return `${name[1]} ${(both ? inner.replace(',', ' and') : inner).replace(/^the quantity |^of /, '')}`
}

/** `\\sim` 有好几个意思，看两头是什么：`1 \\sim 3` 是范围，`X \\sim N(0, 1)` 是服从。 */
export function similarOf(before: string | undefined, after = '', next: string | undefined, about: string): Pair {
  if (/^\d/.test(before ?? '') && /^\d/.test(after)) return ['到', 'to']
  if (after === '\\triangle' || /相似/.test(about)) return ['相似于', 'is similar to']
  if (/^\\(?:mathrm|mathcal|text|operatorname|chi)/.test(after) || (/^(?:[A-Z]|t|[A-Z][a-z]+|\\Gamma|\\pi)$/.test(after) && next === '(') || /分布|抽样|采样|distribut|sampl/i.test(about)) return ['服从', 'follows']
  return RELATIONS['\\sim']!
}

/** 矩阵里的 `a_{12}` 是第一行第二列，一位一位念，不是「a 十二」。 */
export const placesOf = (low: string, zh: boolean, about: string): string => (zh && /^[1-9]{2}$/.test(low) && isMatrix(about) ? [...low].map((digit) => '零一二三四五六七八九'[Number(digit)]).join('') : low.replace(/，/g, ' '))
