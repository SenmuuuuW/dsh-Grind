/** 联网补查：AI 只推荐；程序读全文、拦截摘要/墙、用户确认后入原书库并挂设计。 */
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { AdvancedAsk } from '../src/host/advanced/model.js'
import { addResearchWebSources, filterResearchRecord } from '../src/host/advanced/research-web.js'
import type { AdvancedWeb } from '../src/host/advanced/web.js'
import { Books } from '../src/host/book/shelf.js'
import type { BookSide } from '../src/host/book/mount.js'
import type { AdvancedDesign, ResearchRecord, ResearchResult } from '../src/model/advanced.js'
import { fakeOffice } from './book/shelf.js'

const dirs: string[] = []
afterEach(async () => {
  while (dirs.length > 0) await rm(dirs.pop()!, { recursive: true, force: true })
})

const result = (n: number, url = `https://example.edu/${n}`): ResearchResult => ({
  query: '热学 往年卷', title: `热学讲义 ${n}`, url, institution: 'example.edu', snippet: `摘要 ${n}`,
})
const recordWith = (results: readonly ResearchResult[]): ResearchRecord => ({
  plan: {
    id: 'r1', gapId: 'direct', sites: ['example.edu'], queries: ['热学 往年卷'], contentToSend: '主题与缺口',
    estimatedCalls: 1, estimatedSeconds: 10, costNote: '以实际为准', createdAt: '2026-01-01T00:00:00Z',
  },
  approved: true, status: 'done', results: [...results],
})
const designWith = (research: readonly ResearchRecord[]): AdvancedDesign => ({
  id: 'ares1', topic: '热学', kind: 'review', locale: 'zh', createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
  stage: 'confirmed', gaps: [], research: [...research], materials: [],
  blueprint: {
    version: 1, topic: '热学', status: 'draft', goal: '理解热学', basisConfidence: 'medium', nodes: [], gaps: [],
  },
  audit: { summary: '旧体检', materials: [], gaps: [] },
})

describe('联网结果筛选与入库', () => {
  it('AI 推荐与理由按每个网址回填；不自动入库', async () => {
    const results = [result(1), result(2)]
    const ask: AdvancedAsk = async () => ({ tokens: 1, text: JSON.stringify({ evaluations: [
      { url: results[0]!.url, relevance: 'high', authority: 'high', recommended: true, reason: '直接讲当前缺口' },
      { url: results[1]!.url, relevance: 'low', authority: 'low', recommended: false, reason: '内容不相关' },
    ] }) })
    const filtered = await filterResearchRecord(recordWith(results), ask, new AbortController().signal, '缺少往年考点')
    expect(filtered.map((one) => [one.recommended, one.relevance, one.authority, one.filterReason])).toEqual([
      [true, 'high', 'high', '直接讲当前缺口'], [false, 'low', 'low', '内容不相关'],
    ])
    expect(filtered.every((one) => one.addedBookId === undefined)).toBe(true)
  })

  it('只评价部分网址会被拒绝，并要求模型修正一次', async () => {
    const results = [result(1), result(2)]
    let calls = 0
    const ask: AdvancedAsk = async () => {
      calls += 1
      return { tokens: 1, text: JSON.stringify({ evaluations: calls === 1
        ? [{ url: results[0]!.url, relevance: 'high', authority: 'high', recommended: true, reason: '只评了一条' }]
        : results.map((one) => ({ url: one.url, relevance: 'medium', authority: 'medium', recommended: false, reason: '仅作备选' })) }) }
    }
    const filtered = await filterResearchRecord(recordWith(results), ask, new AbortController().signal, '缺少资料')
    expect(calls).toBe(2)
    expect(filtered).toHaveLength(2)
    expect(filtered.every((one) => one.recommended === false)).toBe(true)
  })

  it('先读全文再生成原书库网页资料并挂到设计；失效旧体检/蓝图关联，避免重复入库', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dtres-'))
    dirs.push(dir)
    const books = new Books(fakeOffice().office, join(dir, 'diagnostic-tutor', 'books'))
    const record = recordWith([result(1), result(2)])
    const design = designWith([record])
    const longText = '热学正文，包含完整的知识讲解与例子。'.repeat(30)
    const web: AdvancedWeb = {
      ready: async () => true, search: vi.fn(async () => []),
      read: vi.fn(async (url: string) => ({ title: `网页 ${url.slice(-1)}`, text: longText })),
    }
    const added = await addResearchWebSources(design, record, record.results.map((one) => one.url), { books } as unknown as BookSide, web, new AbortController().signal, () => '2026-03-01T00:00:00Z')
    expect(added.added).toBe(2)
    expect(design.materials).toHaveLength(2)
    expect(design.materials.every((material) => material.bookKind === 'web' && material.role === 'other' && material.bookId !== undefined)).toBe(true)
    expect(new Set(design.materials.map((material) => material.id)).size).toBe(2)
    expect(design.materials[0]!.text).toContain('热学正文')
    expect(record.results.every((one) => one.addedBookId !== undefined && one.addedAt === '2026-03-01T00:00:00Z')).toBe(true)
    expect((await books.get(design.materials[0]!.bookId!))?.kind).toBe('web')
    expect(design.audit).toBeUndefined()
    expect(design.blueprint?.status).toBe('stale')
    expect(design.stage).toBe('materials')
    expect(design.gaps).toEqual([])
    await expect(addResearchWebSources(design, record, [record.results[0]!.url], { books } as unknown as BookSide, web, new AbortController().signal, () => '2026-03-01T00:00:00Z'))
      .rejects.toThrow('已经加入过书库')
    expect(design.materials).toHaveLength(2)
  })

  it('只读到摘要/空页或付费墙阻挡的短正文不生成书库资料，设计不变', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dtres-'))
    dirs.push(dir)
    const books = new Books(fakeOffice().office, join(dir, 'diagnostic-tutor', 'books'))
    const record = recordWith([result(1)])
    const design = designWith([record])
    const web: AdvancedWeb = {
      ready: async () => true, search: vi.fn(async () => []),
      read: vi.fn(async () => ({ title: '只有摘要', text: '请登录后查看完整内容。' })),
    }
    await expect(addResearchWebSources(design, record, [record.results[0]!.url], { books } as unknown as BookSide, web, new AbortController().signal, () => '2026-03-01T00:00:00Z'))
      .rejects.toThrow('不能当作完整资料加入书库')
    expect(design.materials).toEqual([])
    expect(record.results[0]!.addedBookId).toBeUndefined()
    expect(design.audit).toBeDefined()
    expect(await books.list()).toEqual([])
  })
})
