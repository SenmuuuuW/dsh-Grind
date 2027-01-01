/** 开头的标准题该问哪几道。开头那句话里说过的不再问，记成他自己的回答。 */
import { alreadySaid } from '../../model/course/already.js'
import { REVIEW_WAY, saysSprint } from '../../model/course/sprint.js'
import type { Course, Told } from '../../model/course/types.js'
import type { Batch } from './state.js'
import { basicsOf, sprintBasics } from './text.js'
import { AXES, waysQuestion } from './ways-text.js'

/** `first`：第一题他答了什么。 */
export function basicBatch({ topic, kind, locale }: Course, first: string | null | undefined): Batch {
  const said = (question: string): string | undefined => alreadySaid(topic, question, locale)
  // 复习的，头一句选了速通，后面问的就不一样
  const sprint = kind === 'review' && saysSprint(said(REVIEW_WAY[locale].question) ?? first, locale)
  const all = sprint ? sprintBasics(locale) : [...basicsOf(kind, locale), ...AXES.map((axis) => waysQuestion(axis, locale))]
  const told = all.flatMap(({ question }): Told[] => { const answer = said(question); return answer === undefined ? [] : [{ question, answer }] })
  return { id: 'basics', own: false, ...(sprint ? {} : { ways: true as const }), told, questions: all.filter(({ question }) => said(question) === undefined) }
}
