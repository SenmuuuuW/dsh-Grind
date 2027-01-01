/** 往年卷 HTTP 全链路：分析后自动关联当前蓝图，课程接口只读返回；改资料角色会作废旧统计。 */
import { mkdtemp, rm } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { afterEach, describe, expect, it } from 'vitest'

import { createAdvancedHandler } from '../src/host/advanced/http.js'
import type { AdvancedAsk } from '../src/host/advanced/model.js'
import { openAdvancedStore } from '../src/host/advanced/store.js'
import type { AdvancedWeb } from '../src/host/advanced/web.js'
import { Books } from '../src/host/book/shelf.js'
import type { BookSide } from '../src/host/book/mount.js'
import { DIMENSIONS } from '../src/model/advanced.js'
import type { Blueprint, BlueprintNode, ExamAnalysis } from '../src/model/advanced.js'
import { P2022, P2023, TOPICS } from './book/papers.js'
import { fakeOffice, readsAs } from './book/shelf.js'

const dirs: string[] = []
afterEach(async () => {
  while (dirs.length > 0) await rm(dirs.pop()!, { recursive: true, force: true })
})

async function call(handler: ReturnType<typeof createAdvancedHandler>, path: string, body?: unknown) {
  const req = Object.assign(Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]), {
    method: body === undefined ? 'GET' : 'POST', url: `/diagnostic-tutor/advanced${path}`, headers: {},
  })
  const res = {
    statusCode: 200, text: '', setHeader() { /* headers not asserted */ },
    end(text: string) { this.text = text },
  }
  await handler(req as unknown as IncomingMessage, res as unknown as ServerResponse, {})
  return { status: res.statusCode, body: JSON.parse(res.text || '{}') as Record<string, unknown> }
}

function point(id: string, title: string): BlueprintNode {
  const factors = DIMENSIONS.map((dimension) => ({ dimension, judgment: 'medium' as const, reason: '依据', origin: 'material' as const, confidence: 'high' as const }))
  return {
    id, title, kind: 'point', weight: 'A', parentId: null, timeShare: 50, prereqIds: [], depth: 'understand', coverage: 'covered',
    weightBasis: { factors }, sources: [{ kind: 'material', ref: '试卷', confidence: 'high' }], confidence: 'high', origin: 'material',
  }
}

describe('往年卷接口', () => {
  it('分析往年卷后自动关联当前蓝图；课程读取接口只读返回；改资料角色后统计作废', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dtexam-http-'))
    dirs.push(dir)
    const books = new Books(fakeOffice().office, join(dir, 'diagnostic-tutor', 'books'), async (source) => {
      const name = typeof source === 'string' ? source : Buffer.from(source).toString('utf8')
      return await readsAs({ pages: name.includes('2022') ? P2022 : P2023 })()
    })
    const a = await books.add(Buffer.from('%PDF-1.7 热学 2022'), '热学 2022 期末.pdf')
    const b = await books.add(Buffer.from('%PDF-1.7 热学 2023'), '热学 2023 期末.pdf')
    const store = await openAdvancedStore(join(dir, 'scripts-store'))
    try {
      const created = await store.create('热学', 'review', 'zh')
      created.stage = 'materials'
      created.materials.push(
        { id: 'm1', name: a.name, role: 'past-exam', text: '', chars: 0, addedAt: '', bookId: a.id, bookKind: 'pdf' },
        { id: 'm2', name: b.name, role: 'past-exam', text: '', chars: 0, addedAt: '', bookId: b.id, bookKind: 'pdf' },
      )
      created.blueprint = {
        version: 1, topic: '热学', status: 'draft', goal: '理解热学', basisConfidence: 'medium',
        nodes: [point('p1', '变凉有多快'), point('p2', '热怎么跑')], gaps: [],
      } satisfies Blueprint
      created.enhancedCourse = { sessionId: 's1', lessonToNode: { l1: 'p1', l2: 'p2' }, createdAt: '' }
      await store.save(created)
      const ask: AdvancedAsk = async ({ system }) => {
        if (system.includes('往年卷题目归类员')) return { tokens: 1, text: JSON.stringify({ topics: TOPICS, aside: [] }) }
        if (system.includes('关联员')) return { tokens: 1, text: JSON.stringify({ links: [
          { topicId: 't1', pointId: 'p1', role: 'primary', confidence: 'high', reason: '主要对应' },
          { topicId: 't1', pointId: 'p2', role: 'related', confidence: 'medium', reason: '同时涉及' },
        ] }) }
        throw new Error('unexpected model call')
      }
      const web: AdvancedWeb = { ready: async () => false, search: async () => [] }
      const handler = createAdvancedHandler({ store, ask, web, shelf: { books } as unknown as BookSide })
      const analyzed = await call(handler, '/exam/analyze', { designId: created.id })
      expect(analyzed.status, JSON.stringify(analyzed.body)).toBe(200)
      const design = analyzed.body.design as { exam?: ExamAnalysis; examUsedAt?: string }
      expect(design.exam?.exam.topics).toHaveLength(3)
      expect(design.exam?.links).toHaveLength(2)
      expect(design.examUsedAt).toBeUndefined()
      const view = await call(handler, '/course-exam?sessionId=s1')
      expect(view.status).toBe(200)
      const examView = view.body.view as { lessons: { lessonId: string; topics: { name: string; links: unknown[] }[] }[]; blueprintUsesExam: boolean }
      expect(examView.blueprintUsesExam).toBe(false)
      expect(examView.lessons.find((lesson) => lesson.lessonId === 'l1')?.topics[0]?.name).toBe('变凉有多快')
      expect(examView.lessons.find((lesson) => lesson.lessonId === 'l1')?.topics[0]?.links).toHaveLength(2)

      const changed = await call(handler, '/material/role', { designId: created.id, materialId: 'm1', role: 'other' })
      expect(changed.status).toBe(200)
      const after = changed.body.design as { exam?: unknown; stage: string }
      expect(after.exam).toBeUndefined()
      expect(after.stage).toBe('materials')
    } finally {
      await store.close()
    }
  })
})
