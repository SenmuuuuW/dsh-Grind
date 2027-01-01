/** 选教材：自己带、按主题找、就用这几本、不要书、回去重选。 */
import { draftOf } from '../../model/book/pick.js'
import type { CourseBook } from '../../model/book/types.js'
import type { Course, CourseView } from '../../model/course/types.js'
import { recommend } from '../textbooks/catalog.js'
import { topics } from '../textbooks/topics.js'
import { CourseError } from './guards.js'

export type Choice = 'own' | 'find' | 'use' | 'skip' | 'revise'

export function pickBooks({ course, phase }: CourseView, choice: Choice, books?: CourseBook[], topic?: string): Partial<Course> {
  if (choice === 'revise') {
    const selection = course.textbooks
    if (phase !== 'planning' || selection?.step !== 'use' || course.plan || !course.books) throw new CourseError('conflict', 'the selection is closed')
    return { books: undefined, textbooks: { ...selection, step: selection.cards ? 'find' : 'own', draft: course.books.map(draftOf), read: undefined } }
  }
  if (phase !== 'textbooks' || !course.textbooks || course.books || course.exam || course.plan || course.confirmedAt) throw new CourseError('conflict', 'the learner is not choosing books')
  if (choice === 'find' && !course.textbooks.topic && topic && Object.hasOwn(topics, topic)) return { textbooks: { ...recommend(course, topic), draft: course.textbooks.draft } }
  if (choice === 'find' && !course.textbooks.cards) return { textbooks: { ...recommend(course), draft: course.textbooks.draft } }
  if (choice === 'use' && !books?.length) throw new CourseError('invalid-input', 'choose chapters first')
  return { textbooks: { ...course.textbooks, step: choice, draft: choice === 'own' || choice === 'find' ? course.textbooks.draft : undefined }, ...(choice === 'use' ? { books } : {}) }
}
