/** 往年卷分析：复用原版拆题、题目位置和统计；模型只做考点归类和知识点关联。 */
import { z } from 'zod'

import { AdvancedError, activePastExamMaterials, linksValidForPoints } from '../../model/advanced.js'
import type { AdvancedDesign, ExamAnalysis, ExamTopicLink } from '../../model/advanced.js'
import { pilesOf, questionName, questionsOf } from '../../model/book/exam.js'
import { sorted, sortIssues } from '../../model/book/sort.js'
import { lineText } from '../../model/book/types.js'
import { SortArgsSchema } from '../../model/course/schema.js'
import { broughtExam, linesOn } from '../book/exam.js'
import type { BookSide } from '../book/mount.js'
import { EXAM_GROUP_SYSTEM, EXAM_LINK_SYSTEM, examGroupRepairUser, examGroupUser, examLinkRepairUser, examLinkUser } from './exam-prompts.js'
import type { AdvancedAsk } from './model.js'
import { parseModelJson } from './prompts.js'

const MOST_EXAM_TEXT = 180_000

interface ExamQuestionInput {
  readonly question: ReturnType<typeof questionsOf>[number]
  readonly paperName: string
  readonly text: string
}

function questionInputOf(exam: Awaited<ReturnType<typeof broughtExam>>, texts: ReadonlyMap<string, string>): ExamQuestionInput[] {
  if (!exam) return []
  const papers = new Map(exam.papers.map((paper) => [paper.key, paper]))
  return questionsOf(exam).map((question) => {
    const paper = papers.get(question.id[0] ?? '')
    return { question, paperName: paper?.name ?? '', text: texts.get(question.id) ?? question.start }
  })
}

const GroupReply = SortArgsSchema

export async function analyzePastExams(design: AdvancedDesign, shelf: BookSide | undefined, ask: AdvancedAsk, signal: AbortSignal, nowIso: () => string): Promise<ExamAnalysis> {
  if (!shelf) throw new AdvancedError('book-unavailable', '原书库服务不可用，无法读取往年卷。', 503)
  const { usable, warnings } = activePastExamMaterials(design)
  if (usable.length === 0) {
    throw new AdvancedError('exam-no-source', warnings[0] ?? '没有找到往年卷。请先把资料角色设为“往年真题/试卷”或先完成资料体检识别角色。', 409)
  }
  const preWarnings = [...warnings]
  const readable: string[] = []
  for (const material of usable) {
    const id = material.bookId!
    if (!await shelf.books.get(id)) {
      preWarnings.push(`试卷「${material.name}」在书库里找不到，已跳过；不影响其他已识别试卷的统计。`)
      continue
    }
    const found = await shelf.books.exam(id)
    if (!found || found.papers.length === 0 || found.papers.every((paper) => paper.questions.length === 0)) {
      preWarnings.push(`试卷「${material.name}」没有识别出题号，已跳过；不影响其他已识别试卷的统计。`)
      continue
    }
    readable.push(id)
  }
  if (readable.length === 0) throw new AdvancedError('exam-no-questions', '这些往年卷里没有识别出题号，无法按题统计。请上传能看清题号的试卷、先完成 OCR，或改用原版支持的手动补题流程。', 422)
  const exam = await broughtExam(shelf.books, readable)
  if (!exam) throw new AdvancedError('exam-unavailable', '有往年卷在书库里找不到或无法读取，请重新上传后再分析。', 409)
  const questions = questionsOf(exam)
  if (questions.length === 0) {
    throw new AdvancedError('exam-no-questions', '这些往年卷里没有识别出题号，无法按题统计。请上传能看清题号的试卷、先完成 OCR，或改用原版支持的手动补题流程。', 422)
  }
  const texts = new Map<string, string>()
  for (const question of questions) {
    const own = await linesOn(shelf.books, exam, question.id)
    texts.set(question.id, Array.isArray(own) ? own.flatMap((part) => part.lines).map((line) => lineText(line)).join('\n').trim() : question.start)
  }
  const inputs = questionInputOf(exam, texts)
  const total = inputs.reduce((sum, entry) => sum + entry.text.length, 0)
  if (total > MOST_EXAM_TEXT) {
    throw new AdvancedError('exam-too-large', `往年卷题目原文合计约 ${total} 字符，超过单次分析上限 ${MOST_EXAM_TEXT} 字符。请只保留要分析的卷子或分批处理。`, 413)
  }
  let issues: string[] = []
  let previous = ''
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const user = attempt === 0 ? examGroupUser(design, exam, inputs) : examGroupRepairUser(design, exam, inputs, issues, previous)
    const reply = (await ask({ system: EXAM_GROUP_SYSTEM, user }, signal)).text
    previous = reply
    try {
      const parsed = GroupReply.parse(parseModelJson(reply))
      const found = sortIssues(exam, parsed)
      if (found.length > 0) throw new Error(found.join('；'))
      const grouped = sorted(exam, parsed)
      const counted = [...preWarnings]
      for (const paper of exam.papers) {
        if (paper.questions.length === 0) counted.push(`试卷「${paper.name}」没有识别出题号，未计入考点统计。`)
      }
      const missingMarks = questions.filter((question) => question.marks === undefined)
      if (missingMarks.length > 0) {
        counted.push(`有 ${missingMarks.length} 道题没有识别出印刷分值，因此相关考点的总分不完整（不会把缺失分值当成 0 分）：${missingMarks.slice(0, 8).map((question) => questionName(grouped, question.id, design.locale)).join('、')}${missingMarks.length > 8 ? ' 等' : ''}。`)
      }
      const aside = grouped.aside ?? []
      if (aside.length > 0) {
        counted.push(`模型把 ${aside.length} 条疑似题目判为“不是题目”，未计入考点统计：${aside.slice(0, 8).map((id) => questionName(grouped, id, design.locale)).join('、')}${aside.length > 8 ? ' 等' : ''}。如判断有误，可点“重新分析”。`)
      }
      return {
        exam: grouped, sourceMaterialIds: usable.map((material) => material.id), createdAt: nowIso(), warnings: counted,
        questionTexts: Object.fromEntries(questions.map((question) => [question.id, texts.get(question.id) ?? question.start])),
      }
    } catch (error) {
      issues = error instanceof Error ? error.message.split('；') : [String(error)]
    }
  }
  throw new AdvancedError('invalid-exam-topics', `往年卷题目归类未通过校验：${issues.join('；')}`, 422, issues)
}

const LinkReply = z.object({
  links: z.array(z.object({
    topicId: z.string().min(1), pointId: z.string().min(1), role: z.enum(['primary', 'related']),
    confidence: z.enum(['high', 'medium', 'low']), reason: z.string().trim().max(200).optional(),
  })).max(500),
})

function linkProblems(design: AdvancedDesign, exam: NonNullable<AdvancedDesign['exam']>, links: readonly ExamTopicLink[]): string[] {
  const issues: string[] = []
  const pointIds = new Set((design.blueprint?.nodes ?? []).filter((node) => node.kind === 'point').map((node) => node.id))
  const topicIds = new Set((exam.exam.topics ?? []).map((topic) => topic.id))
  const pairs = new Set<string>()
  const primary = new Map<string, number>()
  for (const link of links) {
    if (!topicIds.has(link.topicId)) issues.push(`不存在的考点 id：${link.topicId}`)
    if (!pointIds.has(link.pointId)) issues.push(`不存在的知识点 id：${link.pointId}`)
    const key = `${link.topicId}\n${link.pointId}`
    if (pairs.has(key)) issues.push(`重复的考点/知识点关联：${link.topicId} → ${link.pointId}`)
    pairs.add(key)
    if (link.role === 'primary') primary.set(link.topicId, (primary.get(link.topicId) ?? 0) + 1)
  }
  for (const [topicId, count] of primary) if (count > 1) issues.push(`考点 ${topicId} 有 ${count} 个 primary，最多只能有一个`)
  return issues
}

/** 把考点挂到当前蓝图的知识点上；只返回关联，不改权重。 */
export async function linkExamTopics(design: AdvancedDesign, ask: AdvancedAsk, signal: AbortSignal, nowIso: () => string): Promise<ExamAnalysis | undefined> {
  const exam = design.exam
  const points = (design.blueprint?.nodes ?? []).filter((node) => node.kind === 'point')
  if (!exam || points.length === 0) return undefined
  let issues: string[] = []
  let previous = ''
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const user = attempt === 0 ? examLinkUser(design, exam.exam, points) : examLinkRepairUser(design, exam.exam, points, issues, previous)
    const reply = (await ask({ system: EXAM_LINK_SYSTEM, user }, signal)).text
    previous = reply
    try {
      const parsed = LinkReply.parse(parseModelJson(reply))
      const links: ExamTopicLink[] = parsed.links.map((link) => ({
        topicId: link.topicId, pointId: link.pointId, role: link.role, confidence: link.confidence,
        ...(link.reason === undefined || link.reason === '' ? {} : { reason: link.reason }),
      }))
      const found = linkProblems(design, exam, links)
      if (found.length > 0) throw new Error(found.join('；'))
      return {
        ...exam, links, linksAt: nowIso(), linkedPointIds: points.map((point) => point.id),
        linkError: undefined,
      }
    } catch (error) {
      issues = error instanceof Error ? error.message.split('；') : [String(error)]
    }
  }
  return { ...exam, links: undefined, linkedPointIds: undefined, linkError: `考点与知识点关联失败：${issues.join('；')}` }
}

export const examLinksCurrent = (design: AdvancedDesign): boolean =>
  linksValidForPoints(design.exam, (design.blueprint?.nodes ?? []).filter((node) => node.kind === 'point').map((node) => node.id))
