/**
 * 导师说的一句话有两个样子：字幕上看的，和耳朵听的。
 * 导师写 `$u = (1, 0)$`，字幕照这样排，配音念「u 等于 1，0」。以前的课里式子是用汉字说的，字幕换成记号，配音照念原话。
 * 标点只停顿，不念出来。斜线念成话，表情不念。
 */
import { struck } from '../text.js'
import { CAPPED, readTex } from './aloud.js'
import { casesOf, tellCases } from './cases.js'
import { chemicalWords, spelled } from './chem.js'
import { dollared, wholeRuns } from './loose.js'
import { mathWords, plainWords, ratioWords } from './numbers.js'
import { namesInText } from './quantity-names.js'
import { rangeWords } from './ranges.js'
import { leftover } from './signs.js'
import { withSymbols } from './symbols.js'
import { sentencesOf } from './timing.js'
import { FACTORIAL, inChinese, typedMath } from './typed.js'
import { unitsInText } from './units.js'

export interface Sentence { readonly text: string; readonly aloud: string }

/** 一条写在一行里的公式。「$5 和 $10」是钱：$ 里侧不能是空格，后面不能紧跟数字。 */
const MATH = /\$(?!\s)([^$\r\n]*[^$\s])\$(?!\d)/g
const isChinese = (text: string): boolean => /[\u3400-\u9fff]/.test(text)
/** 说的是代码：`x == 5`、`x += 1`。公式里的 `\delta^*=E` 不是。 */
const CODE = { test: (text: string): boolean => /`|==|[-+*!]=|=>|->|::|\(\)/.test(text.replace(MATH, '')) }
/** 没写 $、直接打出来的式子：`x = 2`。 */
const TYPED = /[a-zA-Z\d)]\s*[=≠≈≤≥×÷]|\^|[²³]|\d⁻?[⁰¹⁴-⁹]/

const NUMBER = '零〇一二两三四五六七八九十百千万点半\\da-zA-Z'
/** 以前的课里坐标写成「一逗号零」：两头都是数才算，真在说标点的不动。 */
const SPELLED = new RegExp(`(?<=[${NUMBER}])\\s*逗号\\s*(?=[正负${NUMBER}])`, 'g')

/** 表情交给语音，会念成「表情符号，困惑」。算式里的 ➕➖➗ 和 ©、♀ 这些字留着。 */
const FACES = /(?![➕➖➗])(?:\p{Emoji_Presentation}|\p{Extended_Pictographic}\ufe0f|[☹☺])[\p{Emoji_Modifier}\ufe0f\u200d]*|[\p{Emoji_Modifier}\u200d\ufe0f\u20e3]/gu
/** 颜文字：`（⊙﹏⊙）`、`(≧∇≦)`。 */
const DRAWN_FACES = /[（(](?=[^()（）]*[⊙∇▽∀∩≧≦﹏￣°^])[^\p{L}\p{N}()（）$\\]{2,10}[)）]/gu
const hasWords = (text: string): boolean => /[\p{L}\p{N}]/u.test(text)

const LETTER = '[dΔ]?[a-zA-Zα-ωΑ-Ω]'
const BETWEEN = new RegExp(`(?<=(?<![a-zA-Z])${LETTER}|\\d|\\))\\s*/\\s*(?=${LETTER}(?![a-zA-Z])|\\d|\\()`, 'g')
/** 没包进 $…$ 的斜线。交给语音，有的念「斜杠」，有的念成「拾」：「3/2」成了「三拾二」。 */
const slashless = (text: string): string => text.replace(/／/g, '/')
  .replace(/(?<![\d/])(\d{4})\/(\d{1,2})\/(\d{1,2})(?![\d/])/g, '$1 年 $2 月 $3 日')
  // 「第 3/5 题」不是分数
  .replace(/(第\s*\d+)\s*\/\s*(?=\d)/g, '$1，')
  .replace(/(?<![\w).]\s*)[-−](?=\d+\s*\/\s*\d)/g, '负 ')
  .replace(/(?<![\d./]|\/\s)(\d+)\s*\/\s*(\d+)(?![\d/]|\.\d|\s*\/)/g, '$2 分之 $1')
  // 「5 元/斤」「8.31 J/K」
  .replace(/(?<=\d\s*(?:千米|公里|厘米|毫米|千克|公斤|毫升|[\u3400-\u9fff]))\/(?=(?!第)[\u3400-\u9fff])/g, '每')
  .replace(/(?<=\d\s+[a-zA-Zμ]{1,4}|\d[a-zA-Zμ]{2,4})\/(?=[a-zA-Z]{1,3}(?![a-zA-Z]))/g, ' 每 ')
  // 「a/b」「V/R」是除，这几个固定的写法不是
  .replace(/(?<![a-zA-Z])(?:I\/O|N\/A|A\/B(?=\s*(?:测|实验|test)))(?![a-zA-Z])/g, (all) => all.replace('/', ' '))
  .replace(BETWEEN, ' 除以 ')
  .replace(/(?<=[a-zA-Z])\/+(?=[a-zA-Z])/g, ' ').replace(/\s*\/+\s*/g, '，')
  .replace(/(?<=[\u3400-\u9fff]) (?=[\u3400-\u9fff])/g, '')

/** 标点不交给语音去猜：引号去掉，括号、破折号、省略号换成停一下。代码里的括号留着。 */
function quiet(text: string, zh: boolean, code: boolean): string {
  const rest = zh ? '，' : ', '
  let out = text.replace(/[“”「」『』《》〈〉"`]/g, '').replace(/\s*[—―]+\s*|\s*(?:…+|\.{3,})\s*/g, rest).replace(/\s*[（）【】]\s*/g, rest)
  if (!code) out = out.replace(/(^|[\s\u3400-\u9fff，。！？；：、])\(([^()]*)\)/g, (_, before: string, inside: string) => `${before.trim()}${rest}${inside}${rest}`)
  out = out.replace(/([，、。！？；：,.!?;:])(?:\s*[，,])+(?=\s|[^\d\s]|$)/g, '$1').replace(/\s*[，,]\s*(?=[，、。！？；：,.!?;:])/g, '').replace(/^[\s，,]+/, '')
  if (!/[，,]\s*$/.test(text)) out = out.replace(/[，,]\s*$/, '')
  // 整句只有标点的，留着原样，免得交出去一句空话
  return hasWords(out) ? out.replace(/ {2,}/g, ' ').trim() : text
}

/** `30°13′20″` 是几度几分几秒。 */
const degrees = (say: string): string => say.replace(/(\d)\s*°\s*(\d{1,2})\s*[′'](?!')(?:\s*(\d{1,2}(?:\.\d+)?)\s*(?:″|"|''))?/g, (_, whole: string, minutes: string, seconds?: string) => `${whole} 度 ${minutes} 分${seconds ? ` ${seconds} 秒` : ''}`)

/** 直接打出来的式子包成公式。单位先换成话，「v=5 m/s」的 m/s 不是除法。没有式子的一个字不动。 */
function wrapped(say: string): string {
  // 一整条的先认出来：「v_t=v_0+at」「P=UI_m」不能拆开，也不能把下划线交给语音
  const plain = unitsInText(degrees(say))
  const units = wholeRuns(plain)
  let [out, at] = ['', 0]
  for (const found of units.matchAll(MATH)) { out += typedMath(units.slice(at, found.index)) + found[0]; at = found.index + found[0].length }
  out += typedMath(units.slice(at))
  return out === plain && degrees(say) === say ? say : out
}

/** 「新参数 = 旧参数 − 学习率」：夹在汉字中间的算式记号。 */
const BETWEEN_WORDS = /(?<=[\u3400-\u9fff）)]\s*)(?:([=+＝＋])|(?<=\s)([-−])(?=\s))(?=\s*[\u3400-\u9fff（(\d])/g
const between = (text: string): string => text.replace(BETWEEN_WORDS, (sign) => (/[=＝]/.test(sign) ? ' 等于 ' : /[+＋]/.test(sign) ? ' 加 ' : ' 减 ')).replace(/(?<=[\u3400-\u9fff]) +(?=[\u3400-\u9fff])/g, '')

/** 公式开头就是前面刚说过的词，只说一遍：「集合 $\{x \mid x > 0\}$」「求和 $\sum$」「铀 $^{235}U$」「二进制数 $(101)_2$」。 */
const AGAIN = /(求和|连乘|求并集|求交集|集合|行列式|[二八]进制|十六进制|[氢氦锂碳氮氧氟钠镁铝硅磷硫氯钾钙铁钴镍铜锌锶锝碘铯钡铅铋钋氡镭钍铀钚镅])数?\s*$/
/** 「磁场的散度 $\nabla \cdot B$」：公式念出来又有这个词的，隔开一下，听着才不像说重了。 */
const NAMED = /(?:条件期望|行列式|协方差|绝对值|反函数|导数|散度|旋度|梯度|期望|方差|转置|极限|内积|阶乘|补集|积分|区间|[秩迹模逆核])\s*$/
function besideWords(before: string, read: string, after: string): string {
  const again = AGAIN.exec(before)?.[1]
  if (again && read.startsWith(again)) return read.slice(again.length).replace(/^，/, '')
  // 「有 $C_5^2$ 种选法」
  if (/^\s*[种个]/.test(after)) return read.replace(/的(?:组合|排列)数$/, '')
  const word = NAMED.exec(before)?.[0].trim()
  return word && read.includes(word) ? `，${read}` : read
}

/**
 * 「w 等于 2 时」：「时」和「十」一个音，听着是「等于 20」，还有的念成钟点「两时」。说「的时候」。
 * 「下午 3 时」「3 时 20 分」真是钟点，不动。
 */
const WHEN = /((?:等于|大于|小于|趋近于|趋于|取|变成|达到|[为是到])(?:(?!上午|下午|中午|早上|晚上|凌晨|[，。；！？]).){0,24}?[\d零一二三四五六七八九十百千万亿])\s*时(?![间刻钟段区速分代期常长差效候序域滞空整许]|\s*(?:\d{1,2}\s*分(?!之)|到\s*\d))/g

/** 念出来是什么，还没管大小写。`formula`：公式念成的话再改一改。`whole`：这句话所在的整步。`about`：在讲什么，同一个记号在不同的课里念法不一样。 */
function spokenOf(say: string, zh: boolean, whole = say, about = whole, formula = (read: string): string => read): string {
  const binary = /二进制|补码|反码/.test(whole)
  const known = zh && !CODE.test(whole) ? wrapped(say) : say
  const typed = zh && !CODE.test(say) && TYPED.test(known.replace(MATH, '')) ? withSymbols(known) : known
  const units = zh ? unitsInText(typed) : typed
  const code = CODE.test(whole)
  // 没写成公式的 CaCO3、5‰
  const written = code ? units : units.split(/(\$(?!\s)[^$\r\n]*[^$\s]\$(?!\d))/).map((piece, i) => (i % 2 === 1 ? piece : chemicalWords(piece, zh).replace(/(\d+(?:\.\d+)?)\s*‰/g, zh ? '千分之 $1' : '$1 per thousand'))).join('')
  const spoken = written.replace(MATH, (all, tex: string, at: number) => { const own = formula(readTex(tex, zh, about)); const read = zh ? besideWords(written.slice(0, at), own, written.slice(at + all.length)) : own; return ` ${zh ? mathWords(read, written.slice(at + all.length), binary) : read} ` }).replace(CAPPED, (one) => ` ${formula(readTex(one, zh))} `)
    .replace(/ {2,}/g, ' ').replace(/ (?=[，。！？；：、,.!?;:）」])|(?<=[，。！？；：、（「]) |(?<=[\u3400-\u9fff]) (?=[\u3400-\u9fff])/g, '').replace(SPELLED, '，').trim()
  // 「对 ∀x」：不说两遍「对」
  const faced = rangeWords(spoken.replace(FACES, '').replace(DRAWN_FACES, '').replace(/对\s*对所有/g, '对所有').replace(/(当[^，。；]{1,24}?时)，\s*\1，/g, '$1，'), zh)
  const plain = code ? faced : leftover(zh ? between(faced).replace(WHEN, '$1 的时候') : faced, zh)
  return quiet(zh ? plainWords(slashless(plain), binary) : ratioWords(plain, zh), zh, CODE.test(say))
}

/** 念出来是什么。`whole`：这句话所在的整步。`around`：这一段导师说的话，听得出 `pp` 是不是在说基因型。 */
export function aloudOf(say: string, zh = isChinese(say), whole = say, around = whole): string {
  if (CODE.test(whole)) return spelled(spokenOf(say, zh, whole))
  const about = around.includes(whole) ? around : `${whole} ${around}`
  if (zh) return spelled(inChinese(tellCases(spokenOf(say, zh, whole, about), casesOf(spokenOf(whole, zh, whole, about), around), zh)))
  const cases = casesOf([...whole.matchAll(MATH)].map(([, tex]) => readTex(tex!, zh, about)).join(' . '), around)
  return spelled(tellCases(spokenOf(say, zh, whole, about, (read) => tellCases(read, cases, zh)), cases, zh, false))
}

/** 字幕上怎么写。里面有代码的不动。 */
export const shownOf = (say: string, zh = isChinese(say)): string => (zh && !CODE.test(say) ? withSymbols(namesInText(wholeRuns(say))) : say)

const ENDLESS = new RegExp(`${FACTORIAL}|!(?==)`, 'g')
/** 按句切开，每句两个样子。公式里的小数点、逗号不断句。`around` 见 `aloudOf`。 */
export function linesOf(written: string, around = written): Sentence[] {
  const say = struck(written)
  // 光一条公式的，看前后说的是哪种话
  const zh = isChinese(say) || (!/[a-zA-Z]{2}/.test(say.replace(MATH, '').replace(/arc|sin|cos|tan|cot|log|ln|lim/g, '')) && isChinese(around))
  const kept: string[] = []
  // 公式先换成一个私用区的字，切完再换回来
  const safe = say.replace(MATH, (all) => { kept.push(all); return String.fromCharCode(0xe000 + kept.length - 1) })
  // `x^2/2!+x^3/3!` 的感叹号是阶乘，不是一句说完了
  return sentencesOf(safe.replace(ENDLESS, '\uf900')).map((piece) => piece.replace(/\uf900/g, '!').replace(/[\ue000-\uf8ff]/g, (ch) => kept[ch.charCodeAt(0) - 0xe000] ?? ''))
    .map((piece) => ({ text: shownOf(piece, zh), aloud: aloudOf(piece, zh, say, around) }))
    // 单独一个表情、一串标点不算一句：光念它有的声音不出声，会被当成坏了。字幕上跟着前一句
    .reduce<Sentence[]>((lines, line) => {
      const last = lines.at(-1)
      if (hasWords(line.aloud)) return [...lines, line]
      return last ? [...lines.slice(0, -1), { ...last, text: `${last.text}${line.text}` }] : lines
    }, [])
}

/** 模型在 JSON 里少写一个反斜杠，`\\times` 就成了制表符加 imes。说的话里不会有这些字符，还原回去。 */
export const mended = (say: string): string => { const whole = restored(say); return whole.replace(MATH, '').includes('\\') ? dollared(whole) : whole }
const restored = (say: string): string => say.replace(/[\t\f\b](?=[a-zA-Z])/g, (ch) => ({ '\t': '\\t', '\f': '\\f', '\b': '\\b' })[ch] ?? '')
  .replace(/\$[^$]+\$/g, (tex) => tex.replace(/\n(?=(abla|eq?|u|ot|otin|i)(?![a-z]))/g, '\\n').replace(/\r(?=(ho|ight|m|angle)(?![a-z]))/g, '\\r'))

/** 把普通的字也包进 $…$ 的，不是公式。 */
const formulaProblem = (tex: string, check: (tex: string) => string | null): string | null =>
  isChinese(tex.replace(/\\(text|mathrm|textbf|operatorname)\s*\{[^{}]*\}/g, '')) ? 'words belong outside of the $…$' : check(tex)

/** 说的话里公式写没写好。`check` 试排一条公式，排不出来就说原因。 */
export function sayProblem(say: string, check: (tex: string) => string | null, name = 'say'): string | null {
  const rest = say.replace(MATH, '')
  if (/[$\\`]|\*\*/.test(rest)) return `${name} is a caption that is also read aloud: write maths as $…$ in one line, and no \\, \` or ** outside of it`
  for (const [, tex] of say.matchAll(MATH)) {
    const problem = formulaProblem(tex!, check)
    if (problem !== null) return `${name}: formula "${tex}" does not typeset: ${problem}`
  }
  return null
}

/** 改不好的时候，只留能显示的。 */
export const plainSay = (say: string, check: (tex: string) => string | null): string =>
  say.split(/(\$(?!\s)[^$\r\n]*[^$\s]\$(?!\d))/).map((piece, i) => (i % 2 === 1 && formulaProblem(piece.slice(1, -1), check) === null ? piece : piece.replace(/[$\\`]|\*\*/g, ''))).join('').trim()
