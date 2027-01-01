/**
 * 增强设计里的往年卷证据：程序拆题、程序计数；模型只负责把题归到考点、把考点关联到知识点。
 * 这部分与知识点蓝图分开保存，考点和统计是只读证据，不改知识点权重。
 */
import type { CourseExam } from './book/exam.js'
import { activeMaterials } from './advanced-reading.js'
import type { AdvancedDesign, AdvancedMaterial, MaterialRole } from './advanced.js'

export type ExamLinkRole = 'primary' | 'related'
export type ExamLinkConfidence = 'high' | 'medium' | 'low'

export interface ExamTopicLink {
  readonly topicId: string
  readonly pointId: string
  readonly role: ExamLinkRole
  readonly confidence: ExamLinkConfidence
  readonly reason?: string | undefined
}

export interface ExamAnalysis {
  /** 原版拆出来的试卷、题目、考点和题目位置；不设置 picked，不把它当原课程考试流程使用。 */
  readonly exam: CourseExam
  readonly sourceMaterialIds: readonly string[]
  readonly createdAt: string
  readonly warnings: readonly string[]
  /** 题目原文，供课程内显示和导师引用；按题目 id 保存。 */
  readonly questionTexts: Readonly<Record<string, string>>
  /** 考点到知识点的只读关联；蓝图节点变化时清空并重新生成。 */
  readonly links?: readonly ExamTopicLink[] | undefined
  readonly linksAt?: string | undefined
  readonly linkError?: string | undefined
  /** 这次关联是按哪一组知识点生成的；与当前蓝图不一致时界面不显示旧关联。 */
  readonly linkedPointIds?: readonly string[] | undefined
}

export const linksValidForPoints = (exam: ExamAnalysis | undefined, pointIds: readonly string[]): boolean => {
  if (!exam?.links || !exam.linkedPointIds) return false
  const [a, b] = [[...exam.linkedPointIds].sort().join('\n'), [...pointIds].sort().join('\n')]
  return a === b
}

export interface ExamQuestionView {
  readonly id: string
  readonly name: string
  readonly marks?: number | undefined
  readonly text: string
  readonly paperName: string
  readonly no: string
}

export interface ExamTopicView {
  readonly id: string
  readonly name: string
  readonly questionCount: number
  readonly paperCount: number
  readonly totalPapers: number
  readonly marks?: number | undefined
  /** 同一道题归到两个考点时会分别出现在两个考点下；统计总数时不能直接相加。 */
  readonly shared: boolean
  readonly questions: readonly ExamQuestionView[]
  readonly links: readonly ExamTopicLink[]
}

export interface ExamLessonView {
  readonly lessonId: string
  readonly pointId: string
  readonly pointTitle: string
  readonly topics: readonly ExamTopicView[]
}

export interface CourseExamView {
  readonly examCreatedAt: string
  readonly blueprintUsesExam: boolean
  readonly warnings: readonly string[]
  readonly lessons: readonly ExamLessonView[]
  readonly unlinked: readonly ExamTopicView[]
  readonly pointTitles: Readonly<Record<string, string>>
  readonly linkError?: string | undefined
}

/** 实际参与设计的往年卷；没有书库文件的旧资料给警告，不能用程序拆题。 */
export function activePastExamMaterials(design: AdvancedDesign): { readonly usable: readonly AdvancedMaterial[]; readonly warnings: readonly string[] } {
  const usable: AdvancedMaterial[] = []
  const warnings: string[] = []
  for (const material of activeMaterials(design)) {
    const role: MaterialRole | 'auto' = material.role !== 'auto'
      ? material.role
      : design.audit?.materials.find((entry) => entry.name === material.name)?.role ?? 'auto'
    if (role !== 'past-exam') continue
    if (material.bookId === undefined) warnings.push(`往年卷「${material.name}」没有书库文件，无法自动拆题；请重新上传原卷。`)
    else usable.push(material)
  }
  return { usable, warnings }
}
