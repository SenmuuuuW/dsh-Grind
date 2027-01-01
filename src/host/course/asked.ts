/** 导师交来的一份小测，理成存得下的样子：答案对得上选项、选项打乱、每一题记到哪个知识点上。 */
import { readoutProblems, saveFigure } from '../../model/circuit/readout.js'
import { circuitProblems, questionCircuit } from '../../model/circuit/quiz.js'
import { questionOf } from '../../model/book/exam.js'
import { isWalk } from '../../model/course/gauge.js'
import { figureProblems, readFigure } from './figure.js'
import type { QuizArgs } from '../../model/course/schema.js'
import type { CourseView, LessonView, Quiz } from '../../model/course/types.js'
import { wrongQuiz } from '../../model/lecture/worked.js'
import { keepsOrder, keyed, MISSES, missesQuestion } from '../../model/options.js'
import { namedOnce } from '../../model/course/once.js'

type Sent = QuizArgs['questions']
/** 选项自己带着的 A、B、C 先去掉；答案和选项差个句号、写成「B」的，认得出就不退回。同一个词的英文名，一道题里只留头一回。 */
export const readable = (sent: Sent): Sent => sent.map((one) => namedOnce({ ...one, ...keyed(one) }))

export function quizProblems({ course }: CourseView, lesson: LessonView, questions: Sent): string[] {
  const problems = questions.flatMap(({ options, answer }, i) => (new Set(options).size !== options.length ? [`question ${i + 1}: each option must be distinct`] : [answer].flat().every((one) => options.includes(one)) ? [] : [`question ${i + 1}: "answer" must be copied exactly from one of its options${typeof answer === 'string' ? '' : ', every one of them'}`]))
  questions.forEach(({ point, of = lesson.id }, i) => { if (point !== undefined && of === lesson.id && lesson.points.length > 0 && point > lesson.points.length) problems.push(`question ${i + 1}: this lesson has points 1 to ${lesson.points.length}`) })
  questions.forEach(({ question, options }, i) => { if (missesQuestion(question, options)) problems.push(`question ${i + 1}: ${MISSES}`) })
  questions.forEach(({ like }, i) => { if (like !== undefined && !(course.exam && questionOf(course.exam, like))) problems.push(`question ${i + 1}: no question "${like}" in the past papers`) })
  // 带着过一遍的课，学习者要的就是一道
  if (questions.length < 2 && !isWalk(lesson)) problems.push('give at least 2 questions')
  questions.forEach((q,i) => problems.push(...(q.figure ? figureProblems(q, readFigure(q.figure)) : q.lab ? readoutProblems(q) : circuitProblems(q)).map(text => `question ${i+1}: ${text}`)))
  if (!problems.length) problems.push(...wrongQuiz(questions))
  return problems
}

/** `places`：只考这几处停下来的地方时才有。 */
export function asked({ course }: CourseView, lesson: LessonView, questions: Sent, shuffled: (options: readonly string[]) => string[], places?: readonly string[]): Quiz['questions'] {
  // 考以前那一节的，记到那一节的知识点上；写的课和知识点对不上就不记，不为这个退回
  const aim = (point: number | undefined, of = lesson.id): Pick<Quiz['questions'][number], 'point' | 'older'> => {
    if (point === undefined) return {}
    if (of === lesson.id) return lesson.points.length === 0 ? {} : { point }
    const from = course.plan?.lessons.find(({ id }) => id === of)
    return from && point <= from.points.length ? { older: { lesson: of, point } } : {}
  }
  return questions.map(({ question, circuit, lab, figure: raw, options: given, answer, why, point, of, place, like }) => {
    // 解析里说着「选 B」「第二项」的，一打乱就指错了，照导师给的顺序放
    const kept = keepsOrder({ question, options: given, why })
    const options = kept ? [...given] : shuffled(given)
    const { figure } = readFigure(raw)
    return { question, ...(figure && { figure }), ...(lab && {lab: saveFigure(lab)}), ...(circuit && {circuit:questionCircuit(circuit)}), options, right: typeof answer === 'string' ? options.indexOf(answer) : answer.map((one) => options.indexOf(one)).sort((a, b) => a - b), why, ...(kept ? { kept } : {}), ...aim(point, of), ...(places ? { pause: places[place! - 1]! } : {}), ...(like === undefined ? {} : { like }) }
  })
}

/** 选项打乱：模型爱把对的放在同一个位置。 */
export function shuffled(options: readonly string[]): string[] {
  const out = [...options]
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[out[i], out[j]] = [out[j]!, out[i]!]
  }
  return out
}

/** 每一题都要说清考的是哪一处，每一处都要考到。 */
export function placeProblems(count: number, questions: Sent): string[] {
  const given = questions.map(({ place }) => place)
  const problems = given.flatMap((place, i) => (place !== undefined && place <= count ? [] : [`question ${i + 1}: "place" must be the number of the place it is about, 1 to ${count}`]))
  for (let place = 1; place <= count; place += 1) if (!given.includes(place)) problems.push(`no question about place ${place}`)
  return problems
}
