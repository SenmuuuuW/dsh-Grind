/**
 * 「1～3」念「1 到 3」。波浪号、短横交给语音，有的停一下就过去，听着像「一，三」。
 *
 * 波浪号还有别的意思：`X～B(n, p)` 是服从，「～5 天」是大约，「好～」是语气。两头说不准的不动。
 */
import { CLOSE, OPEN } from './units.js'

const WAVE = '[~～〜]'
const COUNTED = '个|天|步|章|节|页|题|次|人|年|月|周|小时|分钟|秒|岁|倍|层|行|列|段|条|种|位|点|级|阶|维|组|元|度|道|堂|课|门|本|遍|句|字|万|亿|[%％℃]'
/** 「图 1-3」「例 2–1」是编号。「第 1-3 章」不是。 */
const LABELLED = /(?:图|表|例|式|公式|习题|练习|定理|引理|定义|命题|推论|性质|figure|fig\.?|table|example|equation|section)\s*$/i
/** 波浪号两头能是什么：数、单位、「周一」「3 月」「甲」。 */
const LEFT = `[\\d%％℃°${CLOSE}]|(?<=\\d\\s*[a-zA-Zμ/]{0,4})[a-zA-Z]|(?<=[\\d一二三四五六七八九十百千万几]\\s*)[日月年号点天周岁度级章节页题步层维阶时秒分个]|(?<=周|星期|第|初|高|大)[一二三四五六]|[甲乙丙丁]|(?<![a-zA-Z])[A-H]`
const RIGHT = `[-−]?\\d|第\\s*\\d|(?:周|星期|初|高|大|第)[一二三四五六日天]|[甲乙丙丁]|[一二三四五六七八九十百千万几]+\\s*[日月年号点天周岁度级章节页题步层维阶时秒分个]|[A-H](?![a-zA-Z(（])`
const DISTRIBUTED = new RegExp(`(?<=[\\p{L}\\d²)）\\u0302-\\u0305])\\s*${WAVE}\\s*(?=(?:[A-Zχt]|Exp|Poisson|Bernoulli|Gamma|Beta|Geom?|Bin)[²a-zA-Z]{0,3}\\s*[(（])`, 'gu')
const YEARS = new RegExp(`(?<![\\d.])(\\d{4})\\s*(?:${WAVE}|[-–—])\\s*(\\d{4})(?=\\s*年(?!级))`, 'g')
const BETWEEN = new RegExp(`(?<=${LEFT})\\s*${WAVE}\\s*(?=${RIGHT})`, 'g')
const ABOUT = new RegExp(`((?:大约|大概|差不多|约)\\s*)?(?<![\\w~～〜])${WAVE}\\s*(?=\\d)`, 'g')
const DASHED = new RegExp(`(?<![\\w.\\-–—=+*/×÷]\\s*)(\\d+(?:\\.\\d+)?)\\s*([-–—])\\s*(\\d+(?:\\.\\d+)?)(?![\\d.\\-–—]|\\s*[=+*/×÷])(?=(\\s*(?:${COUNTED}))?)`, 'g')

export function rangeWords(text: string, zh: boolean): string {
  if (!/[~～〜–—-]/.test(text)) return text
  const to = zh ? ' 到 ' : ' to '
  return text.replace(DISTRIBUTED, zh ? ' 服从 ' : ' follows ')
    .replace(YEARS, (_, a: string, b: string) => (zh ? `${a} 年到 ${b} ` : `${a} to ${b}`))
    .replace(BETWEEN, to)
    .replace(DASHED, (all, a: string, dash: string, b: string, counted: string | undefined, at: number) => {
      // 减号常被打成短横：后面数得出来的、或者用的是连接号，才当成范围
      if (LABELLED.test(text.slice(0, at)) || Number(a) >= Number(b) || /^0\d/.test(a) || a.length > 7) return all
      return dash === '-' && counted === undefined ? all : `${a}${to}${b}`
    })
    .replace(ABOUT, (_, said: string | undefined) => said ?? (zh ? '大约 ' : 'about '))
}
