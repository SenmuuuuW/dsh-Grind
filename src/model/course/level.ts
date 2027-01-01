/**
 * 开课前问基础：听出「这门课我一点没学过」，和给没学过的人留一条好走的路。
 *
 * 以前只认点了「完全没接触过」那一个选项的。自己写「大三，概率论学过，数理统计没学过」的人，照样被拿这门课的术语一题题地考。
 */
import type { Locale } from '../lecture/types.js'

const NEVER_ZH = /(?:从来?)?(?:没有?|未曾?|不曾)(?:真正)?(?:学|接触|了解|碰|看|听说?|上)过(?!多少|几|太多|完|全|透|很)|(?:没有?)(?:任何|什么)?基础|(?:一点|任何|什么)?基础(?:都|也)?没有?|基础(?:是|为)?零|零\s*基础|0\s*基础|(?:纯|完全是|真)?小白|一窍不通|(?:第一次|头一回|头一次|刚开始|刚刚?|才开始)\s*(?:学|接触|听说)|(?:完全|什么都|啥都|一点都?|一点也|根本)\s*(?:不会|不懂|不了解|不知道)/
/** 学过一些、只是不够的，不是从来没学过。 */
const SOME_ZH = /有些|有的|部分|一些|一半|几章|后面|不是|并非|没怎么|没认真|没系统|没深入|没好好|不成体系|除了/
const HAD_ZH = /(?<![没未不])(?:有?学过|上过|接触过|看过|自学|会(?!不会)|懂|熟|了解|做过|考过|用过|忘)/
const NEVER_EN = /\bnever\s+(?:really\s+)?(?:learn|studi|taken|took|touch|done|seen|heard|had|been)\w*|\b(?:have\s?n[o']?t|haven['’]t|did\s?n['’]?t|did not|have not)\s+(?:ever\s+)?(?:learn|stud|tak|took|touch|seen|heard|done)\w*|\b(?:complete|total|absolute|pure)?\s*beginner\b|\bfrom (?:scratch|zero)\b|\b(?:(?:do not|don't) have (?:any )?|no |zero )(?:prior |previous )?(?:background|experience|knowledge)\b|\b(?:completely |totally )?new to\b|\bfirst time\b|\bknow nothing\b/i
const SOME_EN = /\bnot (?:entirely |completely )?new to|\bnot (?:a |an )?(?:complete |total |absolute )?beginner|\b(?:much|(?<!at )all|everything|enough|properly|seriously|systematically|some|parts?|half|except|since|in years|recently|lately)\b/i
const HAD_EN = /\b(?:learned|learnt|studied|took|taken|know|understand|did|used|familiar|passed)\b/i

/** 除了「没学过」，这半句里剩下的说的是哪门课。「我」「以前」「这门课」不算。 */
const FILLER = /这门课?|这个|这些|这方面|这块|它|此前|以前|之前|从来|本人|小学|初中|高中|大学|完全|根本|压根|几乎|真的?|还|都|我|是|的|对|也|大[一二三四]|高[一二三]|初[一二三]|研[一二三]|本科|但是?|不过|只是|而且|现在|目前|属于|吧|呢|啊|了|\b(?:i've|i'm|i|have|am|a|an|the|to|it|this|that|any|anything|of|at|all|my|is|but|and|subject|topic|about|before|really|just|completely|totally|year|student|in|with)\b/gi
const letters = (text: string): string => text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
/** 整个科目名称要对上。共享“化学”“chemistry”等词尾没有区分力。 */
function overlaps(subject: string, topic: string): boolean {
  const own = letters(subject)
  if (!own) return false
  const full = letters(topic)
  if (/^[a-z0-9 ]+$/.test(own)) return (' ' + full + ' ').includes(' ' + own + ' ')
  return full.replace(/\s/g, '').includes(own.replace(/\s/g, ''))
}
const OTHERS = /(?:给|教|带|辅导|帮助|讲给|面向).*(?:小白|新手|零基础|同学|学生)|同学|同桌|朋友|别人|家人|孩子|学生|他们|她们|^(?:他|她)|\b(?:friend|classmate|student|pupil|children|child|he|she|they|teach|teaching|explain to)\b/i

/** 只有本人起点的回答可以决定是否略过术语摸底，目的、时间和考试目标不参与。 */
export const asksBackground = (question: string): boolean =>
  !/目的|目标|想(?:用|拿|学到|考)|时间|什么时候|多久|为什么|用来|打算|为了|给谁|\b(?:why|goal|purpose|when|how far|time|want|what result)\b/i.test(question) &&
  /基础|现在是什么感觉|熟吗|学过|学到哪|起点|水平|底子|接触过|背景|会哪些|\b(?:background|starting from|starting point|how well|feel right now|familiar|experience|level|prior knowledge)\b/i.test(question)

/** 学习者自己写的话里，说没说这门课一点没学过。说的是别的课（「微积分没学过」）、只是学得不够的，都不算。 */
export function saysNever(answer: string, topic: string): boolean {
  const about = (clause: string, pattern: RegExp): boolean => { const rest = clause.replace(new RegExp(pattern.source, `${pattern.flags.replace('g', '')}g`), ' ').replace(FILLER, ' '); return letters(rest) === '' || overlaps(rest, topic) }
  // 括号里多半是在列学过哪几章
  const clauses = answer.replace(/’/g, "'").replace(/[（(][^（）()]*[）)]/g, ' ').split(/[，,。.；;！!？?\n]|但是?|不过|\bbut\b|\bthough\b|\band\b/i).map((one) => one.trim()).filter(Boolean)
  const never = clauses.filter((one) => !OTHERS.test(one) && ((NEVER_ZH.test(one) && !SOME_ZH.test(one)) || (NEVER_EN.test(one) && !SOME_EN.test(one))))
  if (!never.some((one) => about(one, NEVER_ZH.test(one) ? NEVER_ZH : NEVER_EN))) return false
  // 另外半句又说这门课学过一些：不能当从来没学过
  return !clauses.some(one => {
    if (never.includes(one) || OTHERS.test(one) || /听说/.test(one)) return false
    if (!HAD_ZH.test(one) && !HAD_EN.test(one) && !SOME_ZH.test(one)) return false
    const subject = one.replace(FILLER, ' ').replace(HAD_ZH, ' ').replace(HAD_EN, ' ').replace(/一部分|一些|一点|几章|部分|\bsome\b/gi, ' ')
    return !letters(subject) || overlaps(subject, topic)
  })
}

/** 每道问「会不会」的题，程序都给一个出口：一个都没见过的人不用硬选。 */
export const NONE_YET: Record<Locale, string> = { zh: '这些都还没学过', en: 'I have not learned any of these' }
/** 导师自己已经写了这样一项的，就用它那一项。 */
const OWN_NONE = /^(?:以上|上面|这些|这几个)?\s*(?:全|全部|都|一个|哪个)?\s*(?:都|也)?\s*(?:还)?\s*(?:没有?(?:学|接触|听说?|见)过|不(?:会|懂|知道|了解|认识|熟))(?:这些)?(?:[，,].*)?$|^(?:none of (?:these|them|the above)|(?:i )?(?:have ?n[o'’]t|haven['’]t|never) (?:learned|seen|met|heard of|studied) (?:any|these|them|it).*)$/i
/** 问的是打算和大纲，不是会不会。 */
const ABOUT_PLANS = /想(?:先|要)?(?:用|拿|做|达到|学到|弄|搞|听|了解|知道|解决|看懂)|(?:感兴趣|好奇|卡在)|打算|目的|目标|用它|考纲|大纲|教材|课本|哪(?:一?本|个版本|年级)|多少时间|为什么|怎么会|想法和你|\b(?:want to|plan to|syllabus|textbook|goal|purpose|which exam|why)\b/i

interface Asked { question: string; options: readonly string[]; multi?: boolean | undefined; newcomer?: boolean | undefined; before?: boolean | undefined; none?: string | undefined }
export function withWayOut<T extends Asked>(question: T, locale: Locale): T & Asked {
  const own = question.options.find((option) => OWN_NONE.test(option.trim()))
  if (own !== undefined) return { ...question, none: own }
  if (question.newcomer || (!question.before && ABOUT_PLANS.test(question.question))) return question
  return { ...question, options: [...question.options, NONE_YET[locale]], none: NONE_YET[locale] }
}

/** 一点没学过的人最多再问这么多道「要用到的东西会不会」。 */
const BEFORE_MOST = 2
/** 一点没学过的人，还值得问的题：想拿它做什么这一类，和学这门课要用到的底子。这门课自己的东西不拿来考他。 */
export function forNewcomer<T extends Asked>(questions: readonly T[]): T[] {
  let before = 0
  return questions.filter((one) => one.newcomer === true || (one.before === true && (before += 1) <= BEFORE_MOST))
}

/** 跳过未问的相邻术语题，保留未知。必要先修和用途题不跟着跳过。 */
export function skipped(questions: readonly Asked[], at: number, said: string | null): null[] {
  const now = questions[at]
  if (!now?.none || said !== now.none || now.before || now.newcomer) return []
  const out: null[] = []
  for (const { none, before, newcomer } of questions.slice(at + 1)) { if (!none || before || newcomer) break; out.push(null) }
  return out
}

/** 旧版会把下一题的“都没学过”自动填满。无法证明本人答过的，保留存档，不转述成自述。 */
export function unasked(questions: readonly Asked[], answers: readonly (string | null)[]): Set<number> {
  const omitted = new Set<number>()
  for (const [i, value] of answers.entries()) {
    if (omitted.has(i)) continue
    const n = skipped(questions, i, value).length
    for (let j = i + 1; j <= i + n && j < answers.length; j++) {
      if (answers[j] !== null && answers[j] !== questions[j]?.none) break
      omitted.add(j)
    }
  }
  return omitted
}

export function toldIn({ questions, answers, skippedFrom }: { questions: readonly Asked[]; answers?: readonly (string | null)[] | undefined; skippedFrom?: number | undefined }) {
  if (!answers) return []
  const hidden = unasked(questions, answers)
  return questions.slice(0, skippedFrom).flatMap(({ question }, i) => hidden.has(i) ? [] : [{ question, answer: answers[i] ?? null }])
}
