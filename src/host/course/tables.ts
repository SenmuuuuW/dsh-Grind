/** 课程存哪几张表。 */
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain'

import { CourseSchema, QuizSchema, WorkSchema } from '../../model/course/schema.js'
import type { Course, Quiz } from '../../model/course/types.js'
import type { Work } from '../../model/course/work.js'

export const COURSE_DOMAIN = 'dtcourse'
export const courseTables = defineDomain({
  name: COURSE_DOMAIN,
  version: 1,
  layout: 'per-record',
  invalidRecords: 'backup-and-skip',
  tables: { courses: domainTable<string, Course>(CourseSchema), quizzes: domainTable<string, Quiz>(QuizSchema), works: domainTable<string, Work>(WorkSchema) },
})
