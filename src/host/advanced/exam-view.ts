/** 把只读往年考点整理成增强面板和正式课程都能展示的视图；只做读取，不修改设计。 */
import { linksValidForPoints } from '../../model/advanced.js'
import type { AdvancedDesign, CourseExamView, ExamAnalysis, ExamTopicLink, ExamTopicView } from '../../model/advanced.js'
import { pilesOf, questionName, questionOf } from '../../model/book/exam.js'

function linksOf(exam: ExamAnalysis, topicId: string, valid: boolean): readonly ExamTopicLink[] {
  return valid ? (exam.links ?? []).filter((link) => link.topicId === topicId) : []
}

function topicViews(design: AdvancedDesign, valid: boolean): ExamTopicView[] {
  const exam = design.exam
  if (!exam) return []
  const counts = new Map<string, number>()
  for (const topic of exam.exam.topics ?? []) for (const id of topic.questions) counts.set(id, (counts.get(id) ?? 0) + 1)
  return pilesOf(exam.exam).map((pile) => {
    const questions = pile.topic.questions.flatMap((id) => {
      const found = questionOf(exam.exam, id)
      if (!found) return []
      return [{
        id, name: questionName(exam.exam, id, design.locale), no: found.question.no,
        ...(found.question.marks === undefined ? {} : { marks: found.question.marks }),
        text: exam.questionTexts[id] ?? found.question.start,
        paperName: found.paper.name,
      }]
    })
    return {
      id: pile.topic.id, name: pile.topic.name, questionCount: pile.times, paperCount: pile.papers.length,
      totalPapers: exam.exam.papers.length, ...(pile.marks === undefined ? {} : { marks: pile.marks }),
      shared: pile.topic.questions.some((id) => (counts.get(id) ?? 0) > 1),
      questions, links: linksOf(exam, pile.topic.id, valid),
    }
  })
}

/** 仅用于增强课程当前会话；按课节列出关联的考点和题目。 */
export function courseExamView(design: AdvancedDesign): CourseExamView | undefined {
  const exam = design.exam
  const course = design.enhancedCourse
  if (!exam || !course) return undefined
  const pointIds = (design.blueprint?.nodes ?? []).filter((node) => node.kind === 'point').map((node) => node.id)
  const valid = linksValidForPoints(exam, pointIds)
  const topics = topicViews(design, valid)
  const lessons = Object.entries(course.lessonToNode).flatMap(([lessonId, pointId]) => {
    const node = design.blueprint?.nodes.find((one) => one.id === pointId)
    if (!node) return []
    const linked = topics.filter((topic) => topic.links.some((link) => link.pointId === pointId))
    return linked.length > 0 ? [{ lessonId, pointId, pointTitle: node.title, topics: linked }] : []
  })
  return {
    examCreatedAt: exam.createdAt, blueprintUsesExam: design.examUsedAt === exam.createdAt,
    warnings: exam.warnings, lessons,
    unlinked: topics.filter((topic) => topic.links.length === 0),
    pointTitles: Object.fromEntries((design.blueprint?.nodes ?? []).filter((node) => node.kind === 'point').map((node) => [node.id, node.title])),
    ...(exam.linkError === undefined ? {} : { linkError: exam.linkError }),
  }
}
