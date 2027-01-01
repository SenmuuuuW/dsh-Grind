/** 小测怎么往下走：答一题，或者先跳过一题。答案按题目的顺序存，所以跳过就是把那一题挪到最后。 */
import { fits } from '../../model/course/picks.js'
import type { Picked } from '../../model/course/picks.js'
import type { Quiz } from '../../model/course/types.js'
import { CourseError } from './guards.js'

function current({ questions, answers }: Quiz, index: number): Quiz['questions'][number] {
  const question = questions[index]
  if (!question) throw new CourseError('not-found', 'no such question')
  if (index !== answers.length) throw new CourseError('conflict', 'this question is already answered')
  return question
}

export function answerOne(quiz: Quiz, index: number, choice: Picked | null): Quiz {
  const question = current(quiz, index)
  if (!fits(choice, question)) throw new CourseError('invalid-input', 'no such option')
  const answers = [...quiz.answers, Array.isArray(choice) ? [...choice].sort((a, b) => a - b) : choice]
  // 以前答过几题的那一份没有时间，补不出来，就都不记
  const times = (quiz.times?.length ?? 0) === index ? { times: [...(quiz.times ?? []), new Date().toISOString()] } : {}
  return { ...quiz, answers, ...times, ...(answers.length === quiz.questions.length ? { answeredAt: new Date().toISOString() } : {}) }
}

export function skipOne(quiz: Quiz, index: number): Quiz {
  const question = current(quiz, index)
  return { ...quiz, questions: [...quiz.questions.filter((_, i) => i !== index), question] }
}
