/** 增强设计的书库资料会挂进正式课程；老师能读书页；改权重重排/移除资料不抢走已开始课节还在用的书。 */
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'

import type { AdvancedDesign, AdvancedMaterial, Blueprint, BlueprintNode } from '../src/model/advanced.js'
import { boot } from './boot.js'
import { seed } from './book/shelf.js'

const factor = (dimension: 'foundation' | 'goalRelevance' | 'examData' | 'prerequisite' | 'difficultyMisconception' | 'materialCoverage') =>
  ({ dimension, judgment: 'medium' as const, reason: '测试依据', origin: 'ai-inferred' as const, confidence: 'medium' as const })
const point = (id: string, title: string, weight: 'A' | 'B' | 'C' | 'D', timeShare: number, prereqIds: string[], materialName: string): BlueprintNode => ({
  id, parentId: 'l1', title, kind: 'point', weight, timeShare, prereqIds, depth: 'understand', coverage: 'covered',
  weightBasis: { factors: ['foundation', 'goalRelevance', 'examData', 'prerequisite', 'difficultyMisconception', 'materialCoverage'].map((d) => factor(d as 'foundation')) },
  sources: [{ kind: 'material', ref: materialName, confidence: 'medium' }], confidence: 'medium', origin: 'material',
})
const base = (id: string, title: string, kind: 'module' | 'lesson', parentId: string | null, materialName: string): BlueprintNode => ({
  id, parentId, title, kind, weight: 'A', timeShare: 0, prereqIds: [], depth: 'understand', coverage: 'covered',
  weightBasis: { factors: [factor('foundation')] }, sources: [{ kind: 'material', ref: materialName, confidence: 'medium' }], confidence: 'medium', origin: 'material',
})

it('正式课程挂上书库资料、老师能读页，并且重排时保留书和已开始课节', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-grind-adv-course-book-'))
  try {
    const book = await seed(root)
    const materialName = book.name
    const blueprint: Blueprint = {
      version: 1, topic: '热学', status: 'confirmed', basisConfidence: 'low',
      nodes: [base('m1', '热学', 'module', null, materialName), base('l1', '温度', 'lesson', 'm1', materialName), point('p1', '温度是什么', 'A', 60, [], materialName), point('p2', '牛顿冷却', 'B', 40, ['p1'], materialName)],
      gaps: [],
    }
    const material: AdvancedMaterial = {
      id: 'm1', name: materialName, role: 'textbook', text: '热学小课本', chars: 5, addedAt: '2026-12-29T00:00:00.000Z', bookId: book.id, bookKind: book.kind,
    }
    const design: AdvancedDesign = {
      id: 'a1', topic: '热学', kind: 'long', locale: 'zh', createdAt: '2026-12-29T00:00:00.000Z', updatedAt: '2026-12-29T00:00:00.000Z',
      stage: 'confirmed', materials: [material], gaps: [], research: [], intake: { foundation: '零基础', goal: '理解', timeAvailable: '每天1小时' },
      blueprint, appliedBlueprint: blueprint,
      route: [{ moduleTitle: '热学', lessons: [
        { title: '温度 · 温度是什么', nodeIds: ['p1'], weight: 'A', minutes: 60, day: 1 },
        { title: '温度 · 牛顿冷却', nodeIds: ['p2'], weight: 'B', minutes: 40, day: 2 },
      ] }],
    }
    await mkdir(join(root, 'diagnostic-tutor'), { recursive: true })
    await writeFile(join(root, 'diagnostic-tutor', 'advanced.json'), JSON.stringify({ version: 1, designs: [design] }), 'utf8')
    const host = await boot({ dir: root })
    try {
      const agent = await host.agent('s1')
      const started = await host.call('/diagnostic-tutor/advanced/start-course', { designId: 'a1', sessionId: 's1' })
      expect(started.status, JSON.stringify(started.body)).toBe(200)
      const startedDesign = started.body.design as AdvancedDesign
      expect(startedDesign.enhancedCourse).toMatchObject({ sessionId: 's1', attachedBooks: [book.id] })
      expect(startedDesign.enhancedCourse?.warnings ?? []).toEqual([])
      const state = await host.call('/diagnostic-tutor/course/state?sessionId=s1')
      expect(state.status).toBe(200)
      const course = (state.body as { view?: { course: { books?: { id: string; picks: number[][] }[] } } }).view?.course
      expect(course?.books).toEqual([expect.objectContaining({ id: book.id, picks: [[1, book.pages]] })])
      const seen = await host.sees(agent)
      expect(seen.names).toContain('book_read')
      expect(seen.text).toContain('THE LEARNER\'S OWN MATERIAL')
      expect(seen.text).toContain('[Advanced Course Materials]')
      expect(seen.text).toContain('Do not teach or require the whole book in one lesson')
      const read = await host.use(agent, 'book_read', { book: book.id, from: 1 })
      expect(String(read.text)).toContain('热学小课本')

      const opened = await host.call('/diagnostic-tutor/course/lesson', { sessionId: 's1', lessonId: 'l1' })
      expect(opened.status, JSON.stringify(opened.body)).toBe(200)
      const edited = await host.call('/diagnostic-tutor/advanced/blueprint/edit', { designId: 'a1', nodeId: 'p1', weight: 'B', timeShare: 60, prereqIds: [] })
      expect(edited.status, JSON.stringify(edited.body)).toBe(200)
      const replanned = await host.call('/diagnostic-tutor/advanced/blueprint/replan', { designId: 'a1' })
      expect(replanned.status, JSON.stringify(replanned.body)).toBe(200)
      const afterReplan = (await host.call('/diagnostic-tutor/course/state?sessionId=s1')).body as { view?: { course: { books?: { id: string }[] }; lessons: { id: string; started: boolean; pages?: { book: string } }[] } }
      expect(afterReplan.view?.course.books?.map((one) => one.id)).toEqual([book.id])
      expect(afterReplan.view?.lessons[0]).toMatchObject({ id: 'l1', started: true, pages: { book: book.id } })
      const removed = await host.call('/diagnostic-tutor/advanced/material/remove', { designId: 'a1', materialId: 'm1' })
      expect(removed.status, JSON.stringify(removed.body)).toBe(200)
      const staleReplan = await host.call('/diagnostic-tutor/advanced/blueprint/replan', { designId: 'a1' })
      expect(staleReplan.status).toBe(422)
      const stillThere = (await host.call('/diagnostic-tutor/course/state?sessionId=s1')).body as { view?: { course: { books?: { id: string }[] }; lessons: { id: string; started: boolean; pages?: { book: string } }[] } }
      expect(stillThere.view?.course.books?.map((one) => one.id)).toEqual([book.id])
      expect(stillThere.view?.lessons[0]).toMatchObject({ id: 'l1', started: true, pages: { book: book.id } })
    } finally { await host.stop() }
  } finally { await rm(root, { recursive: true, force: true }) }
})

it('旧版无书库引用的资料不会被假装挂进课堂，并给出可见警告', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-grind-adv-old-material-'))
  try {
    const materialName = '旧资料.md'
    const blueprint: Blueprint = {
      version: 1, topic: '旧资料测试', status: 'confirmed', basisConfidence: 'low',
      nodes: [base('m1', '课程', 'module', null, materialName), base('l1', '第一课', 'lesson', 'm1', materialName), point('p1', '知识点', 'A', 100, [], materialName)],
      gaps: [],
    }
    const design: AdvancedDesign = {
      id: 'a1', topic: '旧资料测试', kind: 'short', locale: 'zh', createdAt: '2026-12-29T00:00:00.000Z', updatedAt: '2026-12-29T00:00:00.000Z',
      stage: 'confirmed', gaps: [], research: [], blueprint, appliedBlueprint: blueprint,
      materials: [{ id: 'm1', name: materialName, role: 'notes', text: '旧版仅设计里保存的文字。', chars: 12, addedAt: '2026-12-29T00:00:00.000Z' }],
      route: [{ moduleTitle: '课程', lessons: [{ title: '第一课 · 知识点', nodeIds: ['p1'], weight: 'A', minutes: 60, day: 1 }] }],
    }
    await mkdir(join(root, 'diagnostic-tutor'), { recursive: true })
    await writeFile(join(root, 'diagnostic-tutor', 'advanced.json'), JSON.stringify({ version: 1, designs: [design] }), 'utf8')
    const host = await boot({ dir: root })
    try {
      const started = await host.call('/diagnostic-tutor/advanced/start-course', { designId: 'a1', sessionId: 's1' })
      expect(started.status, JSON.stringify(started.body)).toBe(200)
      const startedDesign = started.body.design as AdvancedDesign
      expect(startedDesign.enhancedCourse?.attachedBooks ?? []).toEqual([])
      expect(startedDesign.enhancedCourse?.warnings?.join(' ')).toContain('旧版仅规划资料')
      const state = await host.call('/diagnostic-tutor/course/state?sessionId=s1')
      const course = (state.body as { view?: { course: { books?: unknown } } }).view?.course
      expect(course?.books).toBeUndefined()
    } finally { await host.stop() }
  } finally { await rm(root, { recursive: true, force: true }) }
})

it('还有未识别扫描页的书不会被硬挂进课堂，并提示先完成 OCR', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-grind-adv-scan-warning-'))
  try {
    const book = await seed(root)
    const file = join(root, 'diagnostic-tutor', 'books', book.id, 'book.json')
    const stored = JSON.parse(await readFile(file, 'utf8')) as { scan?: { all: number[]; todo: number[] } }
    stored.scan = { all: [1, 2], todo: [2] }
    await writeFile(file, JSON.stringify(stored), 'utf8')
    const materialName = book.name
    const blueprint: Blueprint = {
      version: 1, topic: '扫描资料测试', status: 'confirmed', basisConfidence: 'low',
      nodes: [base('m1', '课程', 'module', null, materialName), base('l1', '第一课', 'lesson', 'm1', materialName), point('p1', '知识点', 'A', 100, [], materialName)],
      gaps: [],
    }
    const design: AdvancedDesign = {
      id: 'a1', topic: '扫描资料测试', kind: 'short', locale: 'zh', createdAt: '2026-12-29T00:00:00.000Z', updatedAt: '2026-12-29T00:00:00.000Z',
      stage: 'confirmed', gaps: [], research: [], blueprint, appliedBlueprint: blueprint,
      materials: [{ id: 'm1', name: materialName, role: 'textbook', text: '热学小课本', chars: 5, addedAt: '2026-12-29T00:00:00.000Z', bookId: book.id }],
      route: [{ moduleTitle: '课程', lessons: [{ title: '第一课 · 知识点', nodeIds: ['p1'], weight: 'A', minutes: 60, day: 1 }] }],
    }
    await mkdir(join(root, 'diagnostic-tutor'), { recursive: true })
    await writeFile(join(root, 'diagnostic-tutor', 'advanced.json'), JSON.stringify({ version: 1, designs: [design] }), 'utf8')
    const host = await boot({ dir: root })
    try {
      const started = await host.call('/diagnostic-tutor/advanced/start-course', { designId: 'a1', sessionId: 's1' })
      expect(started.status, JSON.stringify(started.body)).toBe(200)
      const startedDesign = started.body.design as AdvancedDesign
      expect(startedDesign.enhancedCourse?.attachedBooks ?? []).toEqual([])
      expect(startedDesign.enhancedCourse?.warnings?.join(' ')).toContain('还有 1 页未识别')
      const state = await host.call('/diagnostic-tutor/course/state?sessionId=s1')
      const course = (state.body as { view?: { course: { books?: unknown } } }).view?.course
      expect(course?.books).toBeUndefined()
    } finally { await host.stop() }
  } finally { await rm(root, { recursive: true, force: true }) }
})
