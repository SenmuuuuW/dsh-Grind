/** 全量阅读：分块不丢字、每块实际读完、失败可断点重试，超过 10 份必须先选择。 */
import { mkdtemp, rm } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { expect, it, vi } from 'vitest'

import { createAdvancedHandler } from '../src/host/advanced/http.js'
import type { AdvancedAsk } from '../src/host/advanced/model.js'
import { openAdvancedStore } from '../src/host/advanced/store.js'
import type { AdvancedWeb } from '../src/host/advanced/web.js'
import { materialChunkPlans, materialReadingComplete, materialReadingPlan } from '../src/model/advanced.js'
import type { AdvancedDesign, Blueprint, BlueprintNode } from '../src/model/advanced.js'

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
const blueprintOf = (materialName: string): Blueprint => ({
  version: 1, topic: '长资料测试', status: 'draft', basisConfidence: 'low',
  nodes: [base('m1', '课程', 'module', null, materialName), base('l1', '第一课', 'lesson', 'm1', materialName), point('p1', '核心概念', 'A', 60, [], materialName), point('p2', '核心概念进阶', 'B', 40, ['p1'], materialName)],
  gaps: [],
})

async function call(handler: ReturnType<typeof createAdvancedHandler>, path: string, body?: unknown): Promise<{ status: number; body: Record<string, unknown> }> {
  const req = Object.assign(Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]), { method: body === undefined ? 'GET' : 'POST', url: path, headers: {} })
  const res = { statusCode: 200, text: '', setHeader() { /* headers not asserted */ }, end(text: string) { this.text = text } }
  await handler(req as unknown as IncomingMessage, res as unknown as ServerResponse, {})
  return { status: res.statusCode, body: JSON.parse(res.text || '{}') as Record<string, unknown> }
}
const web: AdvancedWeb = { ready: vi.fn(async () => false), search: vi.fn(async () => []) }
const auditJson = (names: readonly string[]): string => JSON.stringify({
  summary: '已读完资料。', materials: names.map((name) => ({ name, role: 'notes', readable: true, coverage: '全部' })), gaps: [],
})
const payloadOf = (user: string): { materials: { name: string; text: string; readMode: string; chunks: number }[] } => {
  const start = user.indexOf('<INPUT_JSON>') + '<INPUT_JSON>'.length
  const end = user.lastIndexOf('</INPUT_JSON>')
  return JSON.parse(user.slice(start, end).trim()) as { materials: { name: string; text: string; readMode: string; chunks: number }[] }
}

it('分块按页和换行切分，所有块拼起来不丢字且每块不超过上限', () => {
  const text = Array.from({ length: 14 }, (_, i) => `[第 ${i + 1} 页]\n${'这一段讲一个概念。'.repeat(600)}`).join('\n\n')
  const chunks = materialChunkPlans(text, 32_000)
  expect(chunks.length).toBeGreaterThan(1)
  expect(chunks.map((chunk) => chunk.text).join('')).toBe(text)
  expect(Math.max(...chunks.map((chunk) => chunk.chars))).toBeLessThanOrEqual(32_000)
  expect(chunks[0]?.pageFrom).toBe(1)
  expect(chunks.at(-1)?.pageTo).toBe(14)
})

it('总量不超过 4.8 万时，单份超过 1.2 万也全文送进体检，不按单份截断', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-grind-adv-direct-'))
  try {
    const store = await openAdvancedStore(dir)
    const name = '中篇资料.md'
    const text = '单份长资料用于验证全文读取。'.repeat(1400)
    let seenText = ''
    let seenMode = ''
    let seenChunks = 0
    const ask: AdvancedAsk = async ({ system, user }) => {
      if (system.includes('资料体检员')) {
        const material = payloadOf(user).materials[0]!
        seenText = material.text
        seenMode = material.readMode
        seenChunks = material.chunks
        return { tokens: 1, text: auditJson([name]) }
      }
      return { tokens: 1, text: 'unexpected' }
    }
    const handler = createAdvancedHandler({ store, ask, web })
    const created = await call(handler, '/create', { topic: '中篇资料测试', kind: 'short' })
    const designId = (created.body.design as { id: string }).id
    await call(handler, '/material', { designId, name, text })
    expect(materialReadingPlan(store.get(designId) as AdvancedDesign)).toMatchObject({ mode: 'direct', prepCalls: 0 })
    const audited = await call(handler, '/audit', { designId })
    expect(audited.status, JSON.stringify(audited.body)).toBe(200)
    expect(seenText).toBe(text)
    expect(seenText.length).toBeGreaterThan(12_000)
    expect(seenMode).toBe('full-text')
    expect(seenChunks).toBe(1)
    await store.close()
  } finally { await rm(dir, { recursive: true, force: true }) }
})

it('长资料逐块读完后再体检和生成蓝图；蓝图复用阅读结果，不重复读', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-grind-adv-reading-'))
  try {
    const store = await openAdvancedStore(dir)
    const name = '长资料.md'
    const text = Array.from({ length: 20 }, (_, i) => `[第 ${i + 1} 页]\n${'资料正文包含定义、例子和练习。'.repeat(700)}`).join('\n\n')
    let readCalls = 0
    let summaryCalls = 0
    let auditUser = ''
    const ask: AdvancedAsk = async ({ system, user }) => {
      if (system.includes('其中一个分块')) {
        readCalls += 1
        return { tokens: 1, text: `第 ${readCalls} 块阅读笔记` }
      }
      if (system.includes('所有分块的阅读笔记')) {
        summaryCalls += 1
        return { tokens: 1, text: '汇总全部资料的完整笔记' }
      }
      if (system.includes('资料体检员')) {
        auditUser = user
        return { tokens: 1, text: auditJson([name]) }
      }
      return { tokens: 1, text: JSON.stringify(blueprintOf(name)) }
    }
    const handler = createAdvancedHandler({ store, ask, web })
    const created = await call(handler, '/create', { topic: '长资料测试', kind: 'short' })
    const designId = (created.body.design as { id: string }).id
    expect((await call(handler, '/material', { designId, name, text })).status).toBe(200)
    const planned = materialReadingPlan(store.get(designId) as AdvancedDesign)
    expect(planned.mode).toBe('chunked')
    const audited = await call(handler, '/audit', { designId })
    expect(audited.status, JSON.stringify(audited.body)).toBe(200)
    const afterAudit = audited.body.design as AdvancedDesign
    expect(materialReadingComplete(afterAudit.materialReading, afterAudit.materials[0]!.id)).toBe(true)
    expect(afterAudit.materialReading?.materials[0]?.chunks).toHaveLength(planned.chunkCalls)
    expect(readCalls).toBe(planned.chunkCalls)
    expect(summaryCalls).toBe(planned.summaryCalls)
    expect(payloadOf(auditUser).materials[0]).toMatchObject({ name, readMode: 'full-coverage-notes', chunks: planned.chunkCalls, text: '汇总全部资料的完整笔记' })
    expect(auditUser).not.toContain('资料正文包含定义、例子和练习。'.repeat(100))
    await call(handler, '/intake', { designId, intake: { foundation: '零基础', goal: '理解', timeAvailable: '每天1小时' } })
    const beforeBlueprint = readCalls
    const afterBlueprintSummary = summaryCalls
    const bp = await call(handler, '/blueprint', { designId })
    expect(bp.status, JSON.stringify(bp.body)).toBe(200)
    expect(readCalls).toBe(beforeBlueprint)
    expect(summaryCalls).toBe(afterBlueprintSummary)
    await store.close()
  } finally { await rm(dir, { recursive: true, force: true }) }
})

it('某个分块读取失败会停止并保存进度；重试只重读失败块，不重复读成功块', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-grind-adv-resume-'))
  try {
    const store = await openAdvancedStore(dir)
    const name = '可重试资料.md'
    const text = Array.from({ length: 12 }, (_, i) => `[第 ${i + 1} 页]\n${'长内容用于测试断点与重试。'.repeat(700)}`).join('\n\n')
    let chunkAttempts = 0
    let failedOnce = false
    const ask: AdvancedAsk = async ({ system }) => {
      if (system.includes('其中一个分块')) {
        chunkAttempts += 1
        if (chunkAttempts === 2 && !failedOnce) { failedOnce = true; throw new Error('临时失败') }
        return { tokens: 1, text: '块笔记' }
      }
      if (system.includes('所有分块的阅读笔记')) return { tokens: 1, text: '汇总笔记' }
      return { tokens: 1, text: auditJson([name]) }
    }
    const handler = createAdvancedHandler({ store, ask, web })
    const created = await call(handler, '/create', { topic: '可重试测试', kind: 'short' })
    const designId = (created.body.design as { id: string }).id
    await call(handler, '/material', { designId, name, text })
    const planned = materialReadingPlan(store.get(designId) as AdvancedDesign)
    const failed = await call(handler, '/audit', { designId })
    expect(failed.status).toBe(502)
    expect((failed.body.error as { code: string }).code).toBe('read-failed')
    const partial = (await call(handler, `/design?id=${designId}`)).body.design as AdvancedDesign
    const progress = partial.materialReading
    expect(progress?.materials[0]?.chunks.filter((chunk) => chunk.note !== undefined).length).toBe(1)
    expect(progress?.materials[0]?.chunks.filter((chunk) => chunk.error !== undefined).length).toBe(1)
    const retried = await call(handler, '/audit', { designId })
    expect(retried.status, JSON.stringify(retried.body)).toBe(200)
    expect(chunkAttempts).toBe(planned.chunkCalls + 1)
    expect(materialReadingComplete((retried.body.design as AdvancedDesign).materialReading, (retried.body.design as AdvancedDesign).materials[0]!.id)).toBe(true)
    await store.close()
  } finally { await rm(dir, { recursive: true, force: true }) }
})

it('超过 10 份必须先选择；只让前 10 份参与时后面的保留但不进体检；上限是 24 份', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-grind-adv-choice-'))
  try {
    const store = await openAdvancedStore(dir)
    let seenNames: string[] = []
    const ask: AdvancedAsk = async ({ system, user }) => {
      if (system.includes('资料体检员')) {
        seenNames = payloadOf(user).materials.map((material) => material.name)
        return { tokens: 1, text: auditJson(seenNames) }
      }
      return { tokens: 1, text: auditJson(seenNames) }
    }
    const handler = createAdvancedHandler({ store, ask, web })
    const created = await call(handler, '/create', { topic: '资料数量测试', kind: 'short' })
    const designId = (created.body.design as { id: string }).id
    for (let i = 1; i <= 11; i += 1) {
      expect((await call(handler, '/material', { designId, name: `资料${i}.md`, text: `第 ${i} 份资料正文` })).status).toBe(200)
    }
    const blocked = await call(handler, '/audit', { designId })
    expect(blocked.status).toBe(409)
    expect((blocked.body.error as { code: string }).code).toBe('materials-choice-required')
    expect(seenNames).toEqual([])
    const chosen = await call(handler, '/material-scope', { designId, mode: 'first10' })
    expect(chosen.status).toBe(200)
    expect((chosen.body.design as AdvancedDesign).materialSelection).toBe('first10')
    const audited = await call(handler, '/audit', { designId })
    expect(audited.status, JSON.stringify(audited.body)).toBe(200)
    expect(seenNames).toHaveLength(10)
    expect(seenNames).not.toContain('资料11.md')
    for (let i = 12; i <= 24; i += 1) {
      expect((await call(handler, '/material', { designId, name: `资料${i}.md`, text: `第 ${i} 份资料正文` })).status).toBe(200)
    }
    const tooMany = await call(handler, '/material', { designId, name: '资料25.md', text: '第 25 份资料正文' })
    expect(tooMany.status).toBe(409)
    expect((tooMany.body.error as { code: string }).code).toBe('too-many-materials')
    await store.close()
  } finally { await rm(dir, { recursive: true, force: true }) }
})
