/** 课程存哪几张表。 */
import { defineDomain, domainTable } from '@deepseek-ai/dsh-storage-domain';
import { CourseSchema, QuizSchema, WorkSchema } from '../../model/course/schema.js';
export const COURSE_DOMAIN = 'dtcourse';
export const courseTables = defineDomain({
    name: COURSE_DOMAIN,
    version: 1,
    layout: 'per-record',
    invalidRecords: 'backup-and-skip',
    tables: { courses: domainTable(CourseSchema), quizzes: domainTable(QuizSchema), works: domainTable(WorkSchema) },
});
//# sourceMappingURL=tables.js.map