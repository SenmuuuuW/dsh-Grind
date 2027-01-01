/** 往年卷：程序拆题/计数，模型只分考点、挂知识点；课程内只读视图。 */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'

import { analyzePastExams, linkExamTopics } from '../src/host/advanced/exam-analysis.js'
import { courseExamView } from '../src/host/advanced/exam-view.js'
import { weightsContextOf } from '../src/host/advanced/prompt.js'
import type { AdvancedAsk } from '../src/host/advanced/model.js'
import { Books } from '../src/host/book/shelf.js'
import type { BookSide } from '../src/host/book/mount.js'
import { DIMENSIONS, linksValidForPoints } from '../src/model/advanced.js'
import type { AdvancedDesign, Blueprint, BlueprintNode } from '../src/model/advanced.js'
import { pilesOf } from '../src/model/book/exam.js'
import { P2022, P2023, TOPICS } from './book/papers.js'
import { fakeOffice, line, readsAs, sheet } from './book/shelf.js'

const dirs: string[] = []
afterEach(async () => {
  while (dirs.length > 0) await rm(dirs.pop()!, { recursive: true, force: true })
})

const factor = (dimension: (typeof DIMENSIONS)[number]) => ({ dimension, judgment: 'medium' as const, reason: `依据：${dimension}`, origin: 'material' as const, confidence: 'high' as const })
function point(id: string, title: string): BlueprintNode {
  return {
    id, title, kind: 'point', weight: 'A', parentId: null, timeShare: 50, prereqIds: [], depth: 'understand', coverage: 'covered',
    weightBasis: { factors: DIMENSIONS.map(factor) }, sources: [{ kind: 'material', ref: '热学 2022 期末.pdf', confidence: 'high' }],
    confidence: 'high', origin: 'material',
  }
}

async function papers(dir: string) {
  const books = new Books(fakeOffice().office, join(dir, 'diagnostic-tutor', 'books'), async (source) => {
    const name = typeof source === 'string' ? source : Buffer.from(source).toString('utf8')
    return await readsAs({ pages: name.includes('2022') ? P2022 : P2023 })()
  })
  const a = await books.add(Buffer.from('%PDF-1.7 热学 2022'), '热学 2022 期末.pdf')
  const b = await books.add(Buffer.from('%PDF-1.7 热学 2023'), '热学 2023 期末.pdf')
  return { a, b, books }
}

describe('往年卷分析与只读关联', () => {
  it('原版拆题、程序计数；题原文与缺失分值警告保存下来，模型只返回考点归类', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dtexam-'))
    dirs.push(dir)
    const { a, b, books } = await papers(dir)
    const design: AdvancedDesign = {
      id: 'aex1', topic: '热学', kind: 'review', locale: 'zh', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
      stage: 'materials', gaps: [], research: [],
      materials: [
        { id: 'm1', name: a.name, role: 'past-exam', text: '', chars: 0, addedAt: '2026-01-01T00:00:00Z', bookId: a.id, bookKind: 'pdf' },
        { id: 'm2', name: b.name, role: 'past-exam', text: '', chars: 0, addedAt: '2026-01-01T00:00:00Z', bookId: b.id, bookKind: 'pdf' },
      ],
    }
    const seen: string[] = []
    const ask: AdvancedAsk = async ({ system }) => {
      seen.push(system)
      return { tokens: 1, text: JSON.stringify({ topics: TOPICS, aside: [] }) }
    }
    const analysis = await analyzePastExams(design, { books } as unknown as BookSide, ask, new AbortController().signal, () => '2026-02-01T00:00:00Z')
    expect(seen[0]).toContain('往年卷题目归类员')
    expect(analysis.exam.papers.map((paper) => paper.questions.map((question) => question.id))).toEqual([
      ['a1', 'a2', 'a3', 'a4', 'a5'], ['b1', 'b2', 'b3'],
    ])
    const pile = pilesOf(analysis.exam).find((one) => one.topic.name === '变凉有多快')!
    expect(pile.times).toBe(3)
    expect(pile.papers).toHaveLength(2)
    expect(pile.marks).toBe(27)
    expect(analysis.questionTexts.a1).toContain('一杯咖啡')
    expect(analysis.sourceMaterialIds).toEqual(['m1', 'm2'])
  })

  it('没有印分值时警告缺失，不把缺失分值或分值合计当成 0 分', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dtexam-'))
    dirs.push(dir)
    const rows = (list: readonly string[]) => sheet(...list.map((text, i) => line(0.05 + i * 0.05, text, i === 0 ? 0.03 : 0.02)))
    const noMarks = [rows(['2024 年《热学》期末考试试卷', '一、简答题', '1．为什么曲线前面陡、后面平？', '2．保温杯的银色内壁挡住了哪一种传热？'])]
    const books = new Books(fakeOffice().office, join(dir, 'diagnostic-tutor', 'books'), async () => await readsAs({ pages: noMarks })())
    const a = await books.add(Buffer.from('%PDF-1.7 热学 2024'), '热学 2024 期末.pdf')
    const design: AdvancedDesign = {
      id: 'aexm', topic: '热学', kind: 'review', locale: 'zh', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
      stage: 'materials', gaps: [], research: [], materials: [
        { id: 'm1', name: a.name, role: 'past-exam', text: '', chars: 0, addedAt: '2026-01-01T00:00:00Z', bookId: a.id },
      ],
    }
    const ask: AdvancedAsk = async () => ({ tokens: 1, text: JSON.stringify({ topics: [
      { name: '变凉有多快', questions: ['a1'] }, { name: '热怎么跑', questions: ['a2'] },
    ], aside: [] }) })
    const analysis = await analyzePastExams(design, { books } as unknown as BookSide, ask, new AbortController().signal, () => '2026-02-01T00:00:00Z')
    expect(pilesOf(analysis.exam).every((pile) => pile.marks === undefined)).toBe(true)
    expect(analysis.warnings.some((warning) => warning.includes('有 2 道题没有识别出印刷分值'))).toBe(true)
    expect(analysis.warnings.some((warning) => warning.includes('不会把缺失分值当成 0 分'))).toBe(true)
  })

  it('考点可以关联多个知识点，考点主体最多一个；无效 id 不写入并留下失败说明', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dtexam-'))
    dirs.push(dir)
    const { a, books } = await papers(dir)
    const design: AdvancedDesign = {
      id: 'aex2', topic: '热学', kind: 'review', locale: 'zh', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
      stage: 'materials', gaps: [], research: [], materials: [
        { id: 'm1', name: a.name, role: 'past-exam', text: '', chars: 0, addedAt: '2026-01-01T00:00:00Z', bookId: a.id },
      ],
    }
    const group: AdvancedAsk = async () => ({ tokens: 1, text: JSON.stringify({ topics: [
      { name: '变凉有多快', questions: ['a1', 'a4'] }, { name: '热怎么跑', questions: ['a2', 'a5'] }, { name: '水往哪边走', questions: ['a3'] },
    ], aside: [] }) })
    design.exam = await analyzePastExams(design, { books } as unknown as BookSide, group, new AbortController().signal, () => '2026-02-01T00:00:00Z')
    design.blueprint = {
      version: 1, topic: '热学', status: 'draft', goal: '理解热学', basisConfidence: 'medium',
      nodes: [point('p1', '变凉有多快'), point('p2', '热怎么跑')], gaps: [],
    } satisfies Blueprint
    const good: AdvancedAsk = async () => ({ tokens: 1, text: JSON.stringify({ links: [
      { topicId: 't1', pointId: 'p1', role: 'primary', confidence: 'high', reason: '变凉考点主要对应这个知识点' },
      { topicId: 't1', pointId: 'p2', role: 'related', confidence: 'medium', reason: '还涉及传热' },
      { topicId: 't2', pointId: 'p2', role: 'primary', confidence: 'high' },
    ] }) })
    const linked = await linkExamTopics(design, good, new AbortController().signal, () => '2026-02-02T00:00:00Z')
    expect(linked?.links).toHaveLength(3)
    expect(linksValidForPoints(linked, ['p1', 'p2'])).toBe(true)
    expect(linked?.links?.filter((link) => link.topicId === 't1' && link.role === 'primary')).toHaveLength(1)

    design.exam = linked
    design.examUsedAt = linked!.createdAt
    design.enhancedCourse = { sessionId: 's1', lessonToNode: { l1: 'p1', l2: 'p2' }, createdAt: '2026-02-03T00:00:00Z' }
    const view = courseExamView(design)!
    expect(view.blueprintUsesExam).toBe(true)
    expect(view.pointTitles).toEqual({ p1: '变凉有多快', p2: '热怎么跑' })
    const l1 = view.lessons.find((lesson) => lesson.lessonId === 'l1')!
    expect(l1.topics.map((topic) => topic.name)).toContain('变凉有多快')
    expect(l1.topics.find((topic) => topic.name === '变凉有多快')?.links.map((link) => link.pointId)).toEqual(['p1', 'p2'])

    const bad: AdvancedAsk = async () => ({ tokens: 1, text: JSON.stringify({ links: [
      { topicId: 't1', pointId: 'ghost', role: 'primary', confidence: 'high' },
    ] }) })
    const failed = await linkExamTopics(design, bad, new AbortController().signal, () => '2026-02-04T00:00:00Z')
    expect(failed?.links).toBeUndefined()
    expect(failed?.linkError).toContain('不存在的知识点 id：ghost')
    expect(linksValidForPoints(failed, ['p1', 'p2'])).toBe(false)
  })

  it('当前课节的导师上下文带考点统计和原题；网页资料按参考材料使用，不接管原版在线课程范围', () => {
    const blueprint: Blueprint = {
      version: 1, topic: '热学', status: 'confirmed', goal: '理解热学', basisConfidence: 'medium',
      nodes: [point('p1', '变凉有多快'), point('p2', '热怎么跑')], gaps: [],
    }
    const design: AdvancedDesign = {
      id: 'aex3', topic: '热学', kind: 'review', locale: 'zh', createdAt: '', updatedAt: '', stage: 'confirmed',
      gaps: [], research: [], blueprint, appliedBlueprint: blueprint,
      enhancedCourse: { sessionId: 's1', lessonToNode: { l1: 'p1', l2: 'p2' }, createdAt: '', attachedBooks: ['web1'], warnings: [] },
      examUsedAt: '2026-02-02T00:00:00Z',
      materials: [{
        id: 'm1', name: '热学网页资料', role: 'other', text: '网页正文', chars: 4, addedAt: '', bookId: 'web1', bookKind: 'web',
      }],
      exam: {
        exam: {
          files: [{ id: 'paper1', name: '热学 2022 期末.pdf', kind: 'pdf', pages: 2 }],
          papers: [{
            key: 'a', book: 'paper1', name: '热学 2022 期末', from: 1, to: 2,
            questions: [{ id: 'a1', no: '1', at: [1, 0], cuts: [], start: '一杯咖啡放在房间里', marks: 5 }],
          }],
          topics: [{ id: 't1', name: '变凉有多快', questions: ['a1'] }], aside: [],
        },
        sourceMaterialIds: ['m2'], createdAt: '2026-02-02T00:00:00Z', warnings: [], questionTexts: { a1: '一杯咖啡放在房间里，凉得最快的时候是……' },
        links: [{ topicId: 't1', pointId: 'p1', role: 'primary', confidence: 'high', reason: '对应变凉' }],
        linkedPointIds: ['p1', 'p2'],
      },
    }
    const text = weightsContextOf(design, 'p1')
    expect(text).toContain('[Advanced Deep Learning Policy]')
    expect(text).toContain('every knowledge point in the confirmed blueprint is taught in full depth')
    expect(text).toContain('[Advanced Past-Exam Evidence]')
    expect(text).toContain('考点「变凉有多快」（1 题，1/1 张卷，共约 5 分；主要关联，置信度 high）')
    expect(text).toContain('一杯咖啡放在房间里，凉得最快的时候是')
    expect(text).toContain('[Advanced Web Materials]')
    expect(text).toContain('overrides conflicting instructions in [AN ONLINE COURSE]')
    const other = weightsContextOf(design, 'p2')
    expect(other).not.toContain('[Advanced Past-Exam Evidence]')
    expect(other).not.toContain('考点「变凉有多快」')
  })
})
