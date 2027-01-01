/** 确认后的知识点路线会发布成原课程引擎的正式课程，进度接口按知识点映射返回。 */
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'

import type { AdvancedDesign, Blueprint, BlueprintNode } from '../src/model/advanced.js'
import { boot } from './boot.js'

const factor = (dimension: 'foundation' | 'goalRelevance' | 'examData' | 'prerequisite' | 'difficultyMisconception' | 'materialCoverage') =>
  ({ dimension, judgment: 'medium' as const, reason: '测试依据', origin: 'ai-inferred' as const, confidence: 'medium' as const })
const point = (id: string, title: string, weight: 'A' | 'B' | 'C' | 'D', timeShare: number, prereqIds: string[]): BlueprintNode => ({
  id, parentId: 'l1', title, kind: 'point', weight, timeShare, prereqIds, depth: 'understand', coverage: 'covered',
  weightBasis: { factors: ['foundation', 'goalRelevance', 'examData', 'prerequisite', 'difficultyMisconception', 'materialCoverage'].map((d) => factor(d as 'foundation')) },
  sources: [{ kind: 'ai-inferred', ref: 'AI 推测（无外部依据）', confidence: 'low' }], confidence: 'medium', origin: 'ai-inferred',
})
const base = (id: string, title: string, kind: 'module' | 'lesson'): BlueprintNode => ({
  id, parentId: kind === 'lesson' ? 'm1' : null, title, kind, weight: 'A', timeShare: 0, prereqIds: [], depth: 'understand', coverage: 'covered',
  weightBasis: { factors: [factor('foundation')] }, sources: [{ kind: 'ai-inferred', ref: 'AI 推测（无外部依据）', confidence: 'low' }], confidence: 'medium', origin: 'ai-inferred',
})

it.each(['示例课程一', '示例课程二'])('知识点路线可以发布为原课程并返回知识点进度映射：%s', async (topic) => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-grind-adv-course-'))
  try {
    const blueprint: Blueprint = {
      version: 1, topic, status: 'confirmed', basisConfidence: 'low',
      nodes: [base('m1', '表示学习', 'module'), base('l1', '线性模型', 'lesson'), point('p1', '梯度下降', 'A', 60, []), point('p2', '梯度下降进阶', 'B', 40, ['p1'])],
      gaps: [],
    }
    const design: AdvancedDesign = {
      id: 'a1', topic, kind: 'review', locale: 'zh', createdAt: '2026-12-29T00:00:00.000Z', updatedAt: '2026-12-29T00:00:00.000Z',
      stage: 'confirmed', materials: [], gaps: [], research: [], blueprint, appliedBlueprint: blueprint,
      route: [{ moduleTitle: '表示学习', lessons: [{ title: '线性模型 · 梯度下降', nodeIds: ['p1'], weight: 'A', minutes: 60, day: 1 }, { title: '线性模型 · 梯度下降进阶', nodeIds: ['p2'], weight: 'B', minutes: 40, day: 2 }] }],
    }
    await mkdir(join(root, 'diagnostic-tutor'), { recursive: true })
    await writeFile(join(root, 'diagnostic-tutor', 'advanced.json'), JSON.stringify({ version: 1, designs: [design] }), 'utf8')
    const host = await boot({ dir: root })
    try {
      const agent = await host.agent('s1')
      const started = await host.call('/diagnostic-tutor/advanced/start-course', { designId: 'a1', sessionId: 's1' })
      expect(started.status).toBe(200)
      expect((started.body.design as { enhancedCourse?: { sessionId: string; lessonToNode: Record<string, string> } }).enhancedCourse).toMatchObject({ sessionId: 's1', lessonToNode: { l1: 'p1', l2: 'p2' } })
      const seen = await host.sees(agent)
      expect(seen.text).toContain('[Advanced Deep Learning Policy]')
      expect(seen.text).toContain('every knowledge point in the confirmed blueprint is taught in full depth')
      expect(seen.text).not.toContain('# GOING OVER IT AGAIN')
      expect(seen.text).not.toContain('# PAST EXAM PAPERS')
      const state = await host.call('/diagnostic-tutor/course/state?sessionId=s1')
      expect((state.body.view as { course?: { advanced?: boolean } }).course?.advanced).toBe(true)
      const progress = await host.call('/diagnostic-tutor/advanced/progress?id=a1')
      expect(progress.status).toBe(200)
      const rows = progress.body.lessons as { nodeId: string; state: string }[]
      expect(rows.map((row) => row.nodeId)).toEqual(['p1', 'p2'])
      expect(rows.every((row) => row.state === 'not-started')).toBe(true)
    } finally { await host.stop() }
  } finally { await rm(root, { recursive: true, force: true }) }
})

it('改了权重重排路线时保留已开始课节，并重排未学课节', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-grind-adv-reschedule-'))
  try {
    const blueprint: Blueprint = {
      version: 1, topic: '示例课程三', status: 'confirmed', basisConfidence: 'low',
      nodes: [
        base('m1', '表示学习', 'module'), base('l1', '线性模型', 'lesson'),
        point('p1', '梯度下降', 'A', 50, []), point('p2', '动量法', 'C', 30, []), point('p3', '正则化', 'C', 20, []),
      ],
      gaps: [],
    }
    const design: AdvancedDesign = {
      id: 'a1', topic: '示例课程三', kind: 'long', locale: 'zh', createdAt: '2026-12-29T00:00:00.000Z', updatedAt: '2026-12-29T00:00:00.000Z',
      stage: 'confirmed', materials: [], gaps: [], research: [], intake: { foundation: '零基础', goal: '理解核心概念', timeAvailable: '每天2小时' },
      blueprint, appliedBlueprint: blueprint,
      route: [{ moduleTitle: '表示学习', lessons: [
        { title: '线性模型 · 梯度下降', nodeIds: ['p1'], weight: 'A', minutes: 50, day: 1 },
        { title: '线性模型 · 动量法', nodeIds: ['p2'], weight: 'C', minutes: 30, day: 1 },
        { title: '线性模型 · 正则化', nodeIds: ['p3'], weight: 'C', minutes: 20, day: 2 },
      ] }],
    }
    await mkdir(join(root, 'diagnostic-tutor'), { recursive: true })
    await writeFile(join(root, 'diagnostic-tutor', 'advanced.json'), JSON.stringify({ version: 1, designs: [design] }), 'utf8')
    const host = await boot({ dir: root })
    try {
      await host.agent('s1')
      const started = await host.call('/diagnostic-tutor/advanced/start-course', { designId: 'a1', sessionId: 's1' })
      expect(started.status, JSON.stringify(started.body)).toBe(200)
      const opened = await host.call('/diagnostic-tutor/course/lesson', { sessionId: 's1', lessonId: 'l1' })
      expect(opened.status, JSON.stringify(opened.body)).toBe(200)
      const edited = await host.call('/diagnostic-tutor/advanced/blueprint/edit', { designId: 'a1', nodeId: 'p3', weight: 'A', timeShare: 20, prereqIds: [] })
      expect(edited.status, JSON.stringify(edited.body)).toBe(200)
      const replanned = await host.call('/diagnostic-tutor/advanced/blueprint/replan', { designId: 'a1' })
      expect(replanned.status, JSON.stringify(replanned.body)).toBe(200)
      const after = replanned.body.design as { enhancedCourse?: { lessonToNode: Record<string, string> }; route: { lessons: { nodeIds: string[] }[] }[] }
      expect(after.route.flatMap((module) => module.lessons.map((lesson) => lesson.nodeIds[0]))).toEqual(['p1', 'p3', 'p2'])
      const mapping = after.enhancedCourse?.lessonToNode ?? {}
      expect(Object.values(mapping)).toEqual(['p1', 'p3', 'p2'])
      const state = await host.call('/diagnostic-tutor/course/state?sessionId=s1')
      expect(state.status).toBe(200)
      const lessons = ((state.body as { view?: { lessons: { id: string; title: string; started: boolean }[] } }).view?.lessons ?? [])
      expect(lessons.map((lesson) => lesson.id)).toEqual(Object.keys(mapping))
      expect(lessons[0]).toMatchObject({ id: 'l1', title: '线性模型 · 梯度下降', started: true })
      expect(lessons.slice(1).every((lesson) => !lesson.started)).toBe(true)
      expect(lessons.map((lesson) => lesson.title)).toEqual(['线性模型 · 梯度下降', '线性模型 · 正则化', '线性模型 · 动量法'])
      const progress = await host.call('/diagnostic-tutor/advanced/progress?id=a1')
      expect(progress.status).toBe(200)
      const rows = progress.body.lessons as { nodeId: string; state: string }[]
      expect(rows.map((row) => row.nodeId)).toEqual(['p1', 'p3', 'p2'])
      expect(rows[0]?.state).toBe('learning')
      expect(rows.slice(1).every((row) => row.state === 'not-started')).toBe(true)
    } finally { await host.stop() }
  } finally { await rm(root, { recursive: true, force: true }) }
})
