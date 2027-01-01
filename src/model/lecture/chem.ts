/**
 * 化学式怎么念：`Na^+` 是「N a 正」，不是「Na 加」；方程式里的箭头是「生成」，不是「到」。
 * 元素的字母先换成全角，后面分大小写、认单词的几步就不会动它；最后 `spelled` 换回来，一个字母一个字母念。
 */
const ELEMENTS = new Set(('H He Li Be B C N O F Ne Na Mg Al Si P S Cl Ar K Ca Sc Ti V Cr Mn Fe Co Ni Cu Zn Ga Ge As Se Br Kr Rb Sr Y Zr Nb Mo Tc Ru Rh Pd Ag Cd In Sn Sb Te I Xe Cs Ba La Ce Pr Nd Sm Eu Gd Tb Dy Ho Er Tm Yb Lu Hf Ta W Re Os Ir Pt Au Hg Tl Pb Bi Po At Rn Fr Ra Ac Th Pa U Np Pu Am').split(' '))
/** 单独一个、没带数字也没带电荷，也认得出是元素的。`Re`、`In`、`As`、`Be`、`Po` 有别的意思。 */
const ALONE = new Set('He Li Na Mg Al Si Cl Ar Ca Ti Cr Mn Fe Ni Cu Zn Br Ag Sn Cs Ba Pt Au Hg Pb Rn Ra'.split(' '))
/** `NaOH` → `['Na', 'O', 'H']`。不全是元素的不认。 */
function elementsOf(word: string): readonly string[] | undefined {
  const parts = word.match(/[A-Z][a-z]?/g) ?? []
  const out: string[] = []
  for (const part of parts) {
    if (ELEMENTS.has(part)) out.push(part)
    else return undefined
  }
  return out.join('') === word && out.length > 0 ? out : undefined
}
const wide = (text: string): string => text.replace(/[a-zA-Z]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) + 0xfee0))
/** 最后一步：全角的换回来，中间空开。 */
export const spelled = (text: string): string => text.replace(/[Ａ-Ｚａ-ｚ]/g, (ch) => ` ${String.fromCharCode(ch.charCodeAt(0) - 0xfee0)} `)
  .replace(/ {2,}/g, ' ').replace(/ (?=[，。！？；：、,.!?;:）」]|$)|^ |(?<=[，。！？；：、]) /g, '')

const ARROW = /\\(?:x?rightarrow|to|longrightarrow|rightleftharpoons|rightleftarrows|xlongequal|xrightleftharpoons|xrightarrow)(?![a-zA-Z])|→|⇌|=/
/** 去掉数字、电荷、箭头和条件，剩下的字母是不是都是元素。 */
function species(tex: string): readonly string[] | undefined {
  const rest = tex.replace(/\\x[a-zA-Z]+\s*(?:\[[^\]]*\])?\s*\{(?:[^{}]|\{[^{}]*\})*\}|\\(?:overset|underset|stackrel)\s*\{[^{}]*\}/g, ' ')
    .replace(/_\{?\d+\}?|\^\{?\d*[+\-−]\}?|\\(?:rightarrow|longrightarrow|to|rightleftharpoons|rightleftarrows|uparrow|downarrow|cdot|text|mathrm|left|right|quad)(?![a-zA-Z])|\\[,;:! ]|[→⇌{}()[\]+=\s\d·↑↓]/g, ' ')
  const words = rest.split(/\s+/).filter(Boolean)
  const all = words.map(elementsOf)
  return words.length > 0 && all.every((one) => one !== undefined) ? all.flatMap((one) => one!) : undefined
}
/** 整条公式是不是在写化学反应：两边都是化学式，中间有箭头。 */
export const isReaction = (tex: string): boolean => ARROW.test(tex) && tex.split(ARROW).every((side) => /[A-Z]/.test(side)) && !/\]\s*\[/.test(tex) && (species(tex)?.length ?? 0) > 2 && /[A-Z][a-z]?(?:\}?_\{?\d|\}?\^\{?\d*[+-])|[A-Z][a-z]?[A-Z]/.test(tex) && !/_\{?\d+\}?\s*[A-Z]_\{?\d+\}?\s*=/.test(tex)

const BOX = /\\(?:mathrm|text|textrm|mathsf|mathbf)\s*\{((?:[^{}]|\{[^{}]*\})*)\}(?=(\s*[_^]\s*\{?\d*[+\-−]?)?)/g
const HAS = /_\{?\d|\^\{?\d*[+\-−]/
/** `\mathrm{Na^+}`、`\text{H}_2\text{SO}_4` 里的元素换成全角。`\mathrm{Var}`、`\mathrm{N}`（牛）不动。 */
export function chemical(source: string, zh: boolean): string {
  const whole = species(source)
  // `Cu(OH)_2`：是两个 OH，不是 H 2
  const tex = whole ? source.replace(/\(([A-Z][^()]*)\)\}?\s*_\s*\{?(\d+)\}?/g, (all, inside: string, count: string) => { const shut = /^[^_]*\}/.test(all.slice(inside.length + 2)); return `,${inside},\\text{${zh ? `${count} 个，` : `times ${count},`}}${shut ? '}' : ''}` }) : source
  const plain = whole !== undefined && whole.length > 1 && HAS.test(tex)
  const boxed = tex.replace(BOX, (all, inner: string, after: string | undefined) => {
    const found = species(inner)
    const marked = HAS.test(inner) || HAS.test(after ?? '') || (plain && inner.length < 12)
    if (found && (found.length > 1 || marked || ALONE.has(found[0]!)) && !(found.length === 1 && !marked && !ALONE.has(inner.trim()))) return `{${wide(inner).replace(/\\([Ａ-Ｚａ-ｚ]+)/g, (_, name: string) => `\\${spelled(name).replace(/ /g, '')}`)}}`
    // 里面有上下标的，拆开当公式念
    return /[_^\\]/.test(inner) && !/^\\text/.test(all) ? `{${inner}}` : all
  })
  return plain ? boxed.replace(/(?<![\\a-zA-Z{]|\\[a-zA-Z]+)[A-Z][a-zA-Z]*(?![a-zA-Z])/g, (word) => (elementsOf(word) ? wide(word) : word)) : boxed
}

/** 没写成公式的 `CaCO3`、`Ca(OH)₂`、`Fe³⁺`：有的声音当成一个单词，或者把数字连着念。只有大写字母的词（`CPU`）不动。 */
const FORMULA = /(?<![a-zA-Z\d_.-])((?:[A-Z][a-z]?[\d₀-₉]{0,2}|\((?:[A-Z][a-z]?[\d₀-₉]{0,2})+\)[\d₀-₉]{0,2}){1,12})([⁰¹²³⁴-⁹]?[⁺⁻])?(\s*[↑↓])?(?![a-zA-Z\d_-])/g
const small = (text: string): string => text.normalize('NFKC').replace(/−/g, '-')
export const chemicalWords = (text: string, zh: boolean): string => text.replace(FORMULA, (all, formula: string, charge: string | undefined, arrow: string | undefined) => {
  const plain = small(formula)
  const found = elementsOf(plain.replace(/[\d()]/g, ''))
  if (!found) return all
  // 全是大写的 H2O、CO2，照原样念就对
  const sure = charge !== undefined || arrow !== undefined || plain !== formula || (found.length > 1 ? /[a-z(]/.test(plain) : ALONE.has(plain) || /^(?:Cl|Br)2$/.test(plain))
  if (!sure) return all
  const said = wide(plain).replace(/\(([^()]*)\)(\d*)/g, (_, inside: string, count: string) => (count ? `，${inside}，${count} 个，` : `，${inside}，`)).replace(/(?<=[Ａ-Ｚａ-ｚ])(?=\d)|(?<=\d)(?=[Ａ-Ｚ])/g, ' ')
  const sign = charge ? ` ${small(charge).replace('+', zh ? ' 正' : ' positive').replace('-', zh ? ' 负' : ' negative').trim()}` : ''
  return `${said.replace(/，$/, '')}${sign}${arrow ? (arrow.trim() === '↑' ? (zh ? '，气体' : ', gas') : zh ? '，沉淀' : ', precipitate') : ''}`
})

const ISOTOPES: Readonly<Record<string, readonly [string, string]>> = {
  H: ['氢', 'hydrogen'], He: ['氦', 'helium'], Li: ['锂', 'lithium'], Be: ['铍', 'beryllium'], B: ['硼', 'boron'], C: ['碳', 'carbon'], N: ['氮', 'nitrogen'], O: ['氧', 'oxygen'], F: ['氟', 'fluorine'], Ne: ['氖', 'neon'], Na: ['钠', 'sodium'], Mg: ['镁', 'magnesium'], Al: ['铝', 'aluminium'], Si: ['硅', 'silicon'], P: ['磷', 'phosphorus'], S: ['硫', 'sulfur'], Cl: ['氯', 'chlorine'], K: ['钾', 'potassium'], Ca: ['钙', 'calcium'],
  Fe: ['铁', 'iron'], Co: ['钴', 'cobalt'], Ni: ['镍', 'nickel'], Cu: ['铜', 'copper'], Kr: ['氪', 'krypton'], Sr: ['锶', 'strontium'], Tc: ['锝', 'technetium'], I: ['碘', 'iodine'], Xe: ['氙', 'xenon'], Cs: ['铯', 'caesium'], Ba: ['钡', 'barium'], Au: ['金', 'gold'], Pb: ['铅', 'lead'], Bi: ['铋', 'bismuth'], Po: ['钋', 'polonium'], Rn: ['氡', 'radon'], Ra: ['镭', 'radium'], Th: ['钍', 'thorium'], Pa: ['镤', 'protactinium'], U: ['铀', 'uranium'], Np: ['镎', 'neptunium'], Pu: ['钚', 'plutonium'], Am: ['镅', 'americium'],
}
const NUMERALS = '零一二三四五六七八九'
const byDigit = (value: string): string => value.replace(/\d/g, (digit) => NUMERALS[Number(digit)]!)
/** `^{14}_{6}C`：课上念「碳 14」。`^1_0n` 是中子，`^0_{-1}e` 是电子。 */
export function isotopes(tex: string, zh: boolean): string {
  const said = (mass: string, below: string | undefined, name: string): string | undefined => {
    const as = (words: string): string => `\\text{${words}}`
    if (name === 'n' && mass === '1') return as(zh ? '中子' : 'a neutron')
    if (name === 'p' && mass === '1') return as(zh ? '质子' : 'a proton')
    if (name === 'e' && mass === '0') return as(/1/.test(below ?? '') ? (/[-−]/.test(below!) ? (zh ? '电子' : 'an electron') : (zh ? '正电子' : 'a positron')) : 'e')
    const found = ISOTOPES[name]
    return found && as(zh ? `${found[0]}${mass.length > 2 ? byDigit(mass) : ` ${mass}`}` : `${found[1]} ${mass}`)
  }
  const [mass, low, name] = ['\\^\\s*\\{?\\s*(\\d+)\\s*\\}?', '_\\s*\\{?\\s*([+\\-−]?\\d+)\\s*\\}?', '\\s*(?:\\\\(?:mathrm|text|textrm)\\s*\\{\\s*([A-Za-z][a-z]?)\\s*\\}|([A-Z][a-z]?|[npe])(?![a-zA-Z]))']
  const before = '(?<=^|[\\s+=>({}→]|\\\\[a-zA-Z]+\\s*)(?:\\{\\}\\s*)?'
  return tex.replace(/\{\s*(\{\})?\s*(\^\{?\d+\}?_\{?-?\d+\}?|_\{?-?\d+\}?\^\{?\d+\}?)\s*\}/g, '$2')
    .replace(new RegExp(`${before}${mass}\\s*${low}${name}`, 'g'), (all, m: string, z: string, a?: string, b?: string) => said(m, z, a ?? b!) ?? all)
    .replace(new RegExp(`${before}${low}\\s*${mass}${name}`, 'g'), (all, z: string, m: string, a?: string, b?: string) => said(m, z, a ?? b!) ?? all)
    .replace(new RegExp(`(?<=^|[+→=]\\s*|\\\\(?:to|rightarrow)\\s*)(?:\\{\\}\\s*)?${mass}${name}`, 'g'), (all, m: string, a?: string, b?: string) => (Number(m) > 1 ? said(m, undefined, a ?? b!) : undefined) ?? all)
    .replace(/(\d+)\s*(?:\{\}\s*)?\\text\{(中子|质子|电子|正电子)\}/g, '$1\\text{ 个$2}')
}

/** `1s^2 2s^2 2p^6`：电子排布，不是平方。 */
export const orbitals = (tex: string, zh: boolean): string => (/^\s*(?:(?:\\(?:mathrm|text)\s*\{)?\[[A-Z][a-z]?\]\}?\s*)?(?:(?:\\[,;! ]|\s)*\d[spdf]\s*\^\s*\{?\d{1,2}\}?)+\s*$/.test(tex)
  ? tex.replace(/(\d)([spdf])\s*\^\s*\{?(\d{1,2})\}?(?:\\[,;! ]|\s)*/g, (_, shell: string, kind: string, count: string) => `\\text{${shell} ${kind} ${count}${zh ? '，' : ','}} `) : tex)

const BASES: Readonly<Record<string, readonly [string, string]>> = { 2: ['二进制', 'binary'], 8: ['八进制', 'octal'], 10: ['十进制', 'decimal'], 16: ['十六进制', 'hex'] }
/** `(1011)_2` 是二进制的 1011，一位一位念，不是一千零一十一。 */
export const radixes = (tex: string, zh: boolean): string => tex
  .replace(/\(\s*(?:\\(?:mathrm|text)\s*\{)?([\dA-F.]+)\}?\s*\)\s*_\s*\{?\s*(2|8|10|16)\s*\}?|(?<![\d.a-zA-Z_^{])([01]{2,}(?:\.[01]+)?)\s*_\s*\{?\s*(2)\s*\}?(?![\d^])/g, (_, a: string | undefined, base: string | undefined, b: string | undefined) => {
    const [value, radix] = [a ?? b!, base ?? '2']
    if (radix === '10') return `\\text{${zh ? '十进制' : 'decimal'} ${value}}`
    const digits = [...value].map((ch) => (ch === '.' ? (zh ? '点' : 'point') : zh && /\d/.test(ch) ? byDigit(ch) : ch))
    return `\\text{${BASES[radix]![zh ? 0 : 1]}${zh && digits.every((one) => /[\u3400-\u9fff]/.test(one)) ? digits.join('') : ` ${digits.join(' ')}`}}`
  })
/** `0.\dot{3}`、`0.\overline{12}`：循环小数。 */
export const recurring = (tex: string, zh: boolean): string => {
  const say = (head: string, loop: string): string => (zh ? `\\text{${byDigit(head.replace('.', '点'))}${byDigit(loop)}，${byDigit(loop)}循环}` : `\\text{${head}${loop}, ${[...loop].join(' ')} repeating}`)
  return tex.replace(/(?<![\d.])(\d+\.\d*)\\dot\s*\{?\s*(\d)\s*\}?(?:\s*(\d*)\s*\\dot\s*\{?\s*(\d)\s*\}?)?/g, (_, head: string, a: string, middle = '', b = '') => say(head, `${a}${middle}${b}`))
    .replace(/(?<![\d.])(\d+\.\d*)\\overline\s*\{\s*(\d+)\s*\}/g, (_, head: string, loop: string) => say(head, loop))
}
