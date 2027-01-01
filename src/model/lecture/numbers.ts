/**
 * 三位以上的数，换成话再交给语音：「3000」有的声音念成「三零零零」，「3 000」「3，000」更是。
 * 后面跟着单位的，单位已经在 `units.ts` 换成话了。
 * 年份、编号、电话、版本号本来就该一个字一个字念，或者说不准，照原样交出去。
 */
import { CLOSE, OPEN } from './units.js'

const DIGITS = '零一二三四五六七八九'
const BIG = ['', '万', '亿', '万亿']
const PLACES = [[1000, '千'], [100, '百'], [10, '十'], [1, '']] as const

/** 一万以内。中间空着的位念一个「零」。 */
function section(n: number): string {
  let [out, gap] = ['', false]
  for (const [place, name] of PLACES) {
    const digit = Math.floor(n / place) % 10
    if (digit === 0) { gap = out !== ''; continue }
    out += `${gap ? '零' : ''}${digit === 2 && place === 1000 ? '两' : DIGITS[digit]}${name}`
    gap = false
  }
  return out
}

/** `3000` →「三千」，`12500.5` →「一万两千五百点五」。太长的原样还回去。 */
export function numberWords(value: string): string {
  const [whole = '', part] = value.split('.')
  if (whole.length > 16) return value
  let [out, gap] = ['', false]
  for (let at = Math.ceil(whole.length / 4) - 1; at >= 0; at -= 1) {
    const n = Number(whole.slice(Math.max(0, whole.length - (at + 1) * 4), whole.length - at * 4))
    if (n === 0) { gap = out !== ''; continue }
    const words = n === 2 && at > 0 ? '两' : out === '' && n >= 10 && n < 20 ? section(n).slice(1) : section(n)
    out += `${out !== '' && (gap || n < 1000) ? '零' : ''}${words}${BIG[at]}`
    gap = false
  }
  return `${out || '零'}${part === undefined ? '' : `点${Array.from(part, (digit) => DIGITS[Number(digit)]).join('')}`}`
}

const LONG = '\\d{3,}(?:\\.\\d+)?'
const joined = (all: string): string => all.replace(/\D+/g, '')
/** 公式里隔开的千位：`3{,}000`、`3\,000`。光一个逗号的可能是在列几个数，最后是 000 才算。 */
export const joinTex = (tex: string): string => tex
  .replace(/(?<![\d.,])\d{1,3}(?:(?:\{,\}|\\,)\d{3})+(?!\d)/g, joined)
  .replace(/(?<![\d.,([{])\d{1,3}(?:(?:,|~|\s|\\[;: ])\d{3})*(?:,|~|\s|\\[;: ])000(?![\d,)\]}])/g, joined)

/**
 * 话里隔开的千位：`3,000`、`3 000`。
 * 括号里逗号隔开的是区间、坐标、数组，几个数分开念；`[1,000]` 这种后面一段 0 开头的，才是一个数。0 开头的也不会是千位。
 */
const joinPlain = (text: string): string => text
  .replace(/(?<![\d.,])[1-9]\d{0,2}(?:,\d{3})+(?![\d,])/g, (all: string, at: number) =>
    (/[[(]\s*[-−+负]?\s*$/.test(text.slice(0, at)) && /^(?:\.\d+)?\s*[\])]/.test(text.slice(at + all.length)) && !/,0/.test(all) ? all : joined(all)))
  .replace(/(?<![\d.,])\d{1,3}(?:[\u00a0\u2009\u202f]\d{3})+(?!\d)|(?<![\d.,]|\d )\d{1,3}(?: \d{3})* 000(?!\d| \d)/g, joined)

/** 一千到两千零几年。「1500 年前」「1000 年来」说的是多久，不是哪一年。 */
const isYear = (value: string, after: string): boolean => /^(1\d|20)\d\d$/.test(value) && /^\s*(年|[级届版款](?![\u3400-\u9fff]))/.test(after)
  && !(/00$/.test(value) && !/^(19|20)/.test(value) && /^\s*年(前(?!后)|后|来|间|的?历史)/.test(after))
/** 前面写明了是编号的，和「IEEE 754」「ISO 9001」。 */
const CODED = /(?:[A-Z]{2,}[\s-]*|(?:编号|学号|工号|房间|门牌|端口|电话|手机|号码|热线|拨打|代码|错误码?|状态码|型号|密码|邮编|口令|验证码|版本)号?\s*[是为:：]?\s*)$/
const COUNTED = /^\s*(?:多|余|来)?(?:个|人|元|块|米|次|条|只|名|位|份|张|本|页|题|字|倍|度|秒|分|斤|克|吨|升|万|亿|行|列|步|件|台|辆|种|组|户|家|公里|千米|厘米|毫米|千克|公斤|小时|平方|立方|毫)/

function isCode(value: string, before: string, after: string): boolean {
  // 「1080p」「4096x2160」
  if (/^(?!K(?![a-zA-Z]))[a-zA-Z]/.test(after)) return true
  if (/^0/.test(value) || CODED.test(before) || /^\s*(房间?|室|路公交|国道|错误)/.test(after)) return true
  if (/^\d{8,}$/.test(value) && !value.endsWith('000')) return true
  // 单写一个 1980，多半是哪一年
  return /^(19|20)\d\d$/.test(value) && !value.endsWith('00') && !COUNTED.test(after)
}

/** 公式念成的话里的数。`after`：公式后面跟着什么。`binary`：在讲二进制，1010 不是一千零一十。 */
export const mathWords = (read: string, after: string, binary: boolean): string => read
  .replace(new RegExp(`(?<![\\d.a-zA-Z])(${LONG})(\\s*%)?(?!\\d)`, 'g'), (all, value: string, percent?: string) => {
    if (/^0/.test(value) || (binary && /^[01]+$/.test(value)) || (read.trim() === value && isYear(value, after))) return all
    return percent ? `百分之${numberWords(value)}` : numberWords(value)
  })

const EDGE = '(?<![\\w.#@-]|[\\w.]:)'
const MINUS = '(?<![\\w).]\\s*)[-−]\\s*'
const PERCENT = new RegExp(`(?:(${MINUS})|${EDGE})(${LONG})\\s*[%％]`, 'g')
const RANGE = new RegExp(`(?<![\\w.-])(\\d+(?:\\.\\d+)?)\\s*[-–~～]\\s*(${LONG})(?![\\d.-]|\\s*年)`, 'g')
const PLAIN = new RegExp(`(?:(${MINUS})|${EDGE})(${LONG})(?!\\d|\\.\\d|\\s*-\\s*\\d)(?:\\s*${OPEN}([^${CLOSE}]*)${CLOSE})?`, 'g')
/** 后面有单位的，两位以内的也说清：「3-5 mL」「-5 ℃」。 */
const SPAN = new RegExp(`(?<![\\w.-])(\\d+(?:\\.\\d+)?)\\s*[-–~～]\\s*(\\d+(?:\\.\\d+)?)(?=\\s*${OPEN})`, 'g')
const BELOW = new RegExp(`${MINUS}(?=\\d[\\d.]*\\s*${OPEN})`, 'g')
const some = (value: string): string => (/^\d{3}/.test(value) ? numberWords(value) : value)

const RATIO = /(?<![\d.:：∶[a-zA-Z])\d+(?:\.\d+)?(?:\s*[:：∶]\s*\d+(?:\.\d+)?)+(?![\d\]:：∶a-zA-Z]|\.\d)/g
/** 「步骤 1：2 加 3」「图 2：3 条线」，冒号后面是要说的话。 */
const LABELLED = /(?:步骤|第|(?<!比)例|图|表|公式|选项|情况|方法|方案|条件|性质|定理|引理|step|case|row|figure|table|example)\s*$/i
const CLOCKED = /上午|下午|早上|早晨|晚上|傍晚|凌晨|中午|几点|点钟|时刻|上课|下课|开会|出发|发车|到达|开始|结束|视频|录像|\b[ap]\.?m\b|o'clock|\bnoon\b|\bmorning\b|\bevening\b/i
const COMPARED = /比(?!如|较|方|赛)|稀释|兑|配|缩|放大|混合|分离|∶|ratio|dilut|mix|scale|proportion|odds/i
/** 「1:1」「9:3:3:1」：有的声音不念中间的冒号，念成「一一」。「8:30」是几点，照原样交出去。 */
export const ratioWords = (text: string, zh: boolean): string => text.replace(RATIO, (all, at: number) => {
  const parts = all.split(/\s*[:：∶]\s*/)
  if (parts.some((part) => /^0\d/.test(part)) || LABELLED.test(text.slice(0, at))) return all
  // 「1:20」说不准是比还是时间，看这句话在说什么；都没说的，1 比几当成比
  const clock = parts.length < 4 && /^(1?\d|2[0-4])$/.test(parts[0]!) && parts.slice(1).every((part) => /^[1-5]\d$/.test(part))
  if (clock && (CLOCKED.test(text) || !(COMPARED.test(text) || parts[0] === '1'))) return all
  return parts.map((part) => (zh ? some(part) : part)).join(zh ? ' 比 ' : ' to ')
})

/** 普通的话里的数。`binary` 同上。 */
export function plainWords(written: string, binary: boolean): string {
  return ratioWords(joinPlain(written), true)
    .replace(PERCENT, (_, minus: string | undefined, value: string) => `${minus ? '负' : ''}百分之${numberWords(value)}`)
    .replace(RANGE, (all, a: string, b: string) => (/^0\d/.test(all) || Number(a) >= Number(b) || a.length > 7 ? all : `${some(a)} 到 ${b}`))
    .replace(SPAN, (all, a: string, b: string) => (Number(a) < Number(b) ? `${some(a)} 到 ${b}` : all))
    .replace(PLAIN, (all, minus: string | undefined, value: string, unit: string | undefined, at: number, text: string) => {
      const start = at + all.indexOf(value)
      const after = text.slice(start + value.length)
      if (unit === undefined && (isYear(value, after) || isCode(value, text.slice(0, start), after))) return all
      if (/^0/.test(value) || (binary && /^[01]+$/.test(value))) return all
      return `${minus ? '负' : ''}${numberWords(value)}${unit ?? ''}`
    }).replace(BELOW, '负 ').replace(new RegExp(`[${OPEN}${CLOSE}]`, 'g'), '')
    .replace(/(?<=[\u3400-\u9fff]) +(?=[\u3400-\u9fff])/g, '')
}
