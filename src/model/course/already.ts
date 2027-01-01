/**
 * 开头那句话里已经说过的，标准题就不再问一遍：「明天期末考定积分，只有一个半小时」，考试时间和能花的时间都有了。
 * 只认说得很明白的；拿不准就照旧问。答案用学习者自己的原话。
 */
import { REVIEW_WAY, SPRINT_HOURS } from './sprint.js'
import type { Locale } from '../schema.js'

const COUNT = '[\\d.一二两三四五六七八九十]+'
const TIME = `(?:${COUNT}\\s*个?半?\\s*(?:小时|钟头|分钟)|半个?小时|一刻钟)`
const DAY = '今天|今晚|明天|明早|明晚|后天|大后天|(?:这|本|下)?(?:周|星期|礼拜)[一二三四五六日天]|\\d{1,2}\\s*月\\s*\\d{1,2}\\s*[日号]'
const EN_TIME = '(?:\\d+(?:\\.\\d+)?|an?|half an|one|two|three)\\s*(?:hours?|hrs?|minutes?|mins?)'

const find = (text: string, ...patterns: readonly string[]): string | undefined => {
  for (const pattern of patterns) {
    const found = new RegExp(pattern, 'i').exec(text)
    const said = found?.slice(1).find((part) => part !== undefined)
    if (said) return said.replace(/\s+/g, ' ').trim()
  }
  return undefined
}

function examIn(topic: string): string | undefined {
  const said = find(topic, `(${DAY})[^，。；,.;？?]{0,12}(?:考试|期[中末]|考(?!虑|研|察|古|证))`, `(?:考试|期[中末]考?)[^，。；,.;？?]{0,6}?(${DAY})`, "\\b(today|tomorrow)(?:['’]s)?\\s+(?:\\w+\\s+){0,2}(?:exam|final|midterm|test)\\b", '\\b(?:exam|final|midterm|test)\\s+(?:is\\s+)?(today|tomorrow)\\b')
  return said === '今晚' ? '今天' : said !== undefined && /^明[早晚]$/.test(said) ? '明天' : said
}
const roomIn = (topic: string): string | undefined => find(topic,
  `(?:只有|就有|只剩|还剩|剩下|能拿出|能抽出|抽得出|打算花|可以花|给我)\\s*(?:大约|大概|最多|不到)?\\s*(${TIME})`,
  `还有\\s*(${TIME})(?=[^，。；,.;]{0,4}考)`,
  `(${TIME})(?:之内|以内|内|里)\\s*(?:要|想|能|得)?\\s*(?:搞懂|弄懂|弄明白|学会|搞定|复习|过一遍|讲完|讲明白)`,
  `\\b(?:only have|only got|have only|got only|just have)\\s+(${EN_TIME})\\b`)
const weeklyIn = (topic: string): string | undefined => find(topic, `((?:每周|每星期|每天)\\s*(?:能|可以|大约|大概|花|有|学)*\\s*${TIME})`)

/** 这道标准题，开头那句话里答过没有。 */
export function alreadySaid(topic: string, question: string, locale: Locale): string | undefined {
  const text = topic.normalize('NFKC')
  if (question === REVIEW_WAY[locale].question) return /速通|速成|突击|\bcram|\bsprint\b/i.test(text) ? REVIEW_WAY[locale].options[1] : undefined
  if (question === SPRINT_HOURS[locale].question || /^(?:现在能留多少时间|How much time do you have now)/i.test(question)) return roomIn(text)
  if (/^(?:什么时候考|When is the exam)/i.test(question)) return examIn(text)
  return /^(?:每周能花多少时间|How much time do you have each week)/i.test(question) ? weeklyIn(text) : undefined
}
