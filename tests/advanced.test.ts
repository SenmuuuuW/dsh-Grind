/** 增强面板：纯函数校验、路线排序、以及走真实处理器与独立存储的完整流程。 */
import { mkdtemp, readdir, rm } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { Readable } from 'node:stream'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createAdvancedHandler } from '../src/host/advanced/http.js'
import { detectLinkConflicts } from '../src/host/advanced/conflicts.js'
import type { AdvancedAsk } from '../src/host/advanced/model.js'
import { weightsContextOf } from '../src/host/advanced/prompt.js'
import { openAdvancedStore } from '../src/host/advanced/store.js'
import type { AdvancedWeb } from '../src/host/advanced/web.js'
import { DIMENSIONS, buildRoute, buildRouteForDesign, blueprintIssues, chapterLinksOf, chapterOrderIssues, chaptersOf, effectiveChapterOrder, nodesByChapterOrder, parseBlueprint, parseAudit, researchPlanBody, scheduleBudget, suggestedChapterOrder } from '../src/model/advanced.js'
import type { AdvancedDesign, Blueprint, BlueprintNode, ResearchResult } from '../src/model/advanced.js'
import type { Course } from '../src/model/course/types.js'

const dirs: string[] = []
afterEach(async () => {
  while (dirs.length > 0) {
    const dir = dirs.pop()
    if (dir) await rm(dir, { recursive: true, force: true })
  }
})

const factor = (dimension: (typeof DIMENSIONS)[number], origin: 'material' | 'ai-inferred' | 'web' = 'ai-inferred', confidence: 'high' | 'medium' | 'low' = 'medium') => ({
  dimension, judgment: 'medium' as const, reason: `依据说明：${dimension}`, origin, confidence,
})
const factors = (origin: 'material' | 'ai-inferred' | 'web' = 'ai-inferred', confidence: 'high' | 'medium' | 'low' = 'medium') =>
  DIMENSIONS.map((dimension) => factor(dimension, origin, confidence))

const materialName = '机器学习的考纲.md'
const webUrl = 'https://example.edu/syllabus'

function node(id: string, title: string, kind: 'module' | 'lesson' | 'point', weight: 'A' | 'B' | 'C' | 'D', timeShare: number, parentId: string | null, prereqIds: string[]): BlueprintNode {
  return {
    id, title, kind, weight, parentId, timeShare, prereqIds, depth: 'understand', coverage: 'covered',
    weightBasis: { factors: factors('material', 'high') },
    sources: [{ kind: 'material', ref: materialName, confidence: 'high' }],
    confidence: 'high', origin: 'material',
  }
}

const baseNodes = (): BlueprintNode[] => [
  node('m1', '表示学习', 'module', 'A', 0, null, []),
  node('l1', '线性模型', 'lesson', 'A', 0, 'm1', []),
  node('p1', '梯度下降', 'point', 'A', 60, 'l1', []),
  {
    ...node('p2', '梯度下降进阶', 'point', 'B', 40, 'l1', ['p1']),
    weightBasis: { factors: factors('web', 'medium') },
    sources: [{ kind: 'web', ref: '课程大纲', url: webUrl, title: 'Example 课程大纲', accessedAt: '2026-12-29', confidence: 'medium' }],
    confidence: 'medium', origin: 'web',
  },
]
const baseBlueprint = (): Blueprint => ({
  version: 1, topic: '机器学习', status: 'draft', goal: '零基础理解核心概念', basisConfidence: 'medium',
  nodes: baseNodes(), gaps: [],
})

describe('知识蓝图校验（纯函数）', () => {
  it('合法的六维依据、合计 100%、无环先修可以通过，并且只能引用已批准的 web URL', () => {
    const bp = baseBlueprint()
    expect(blueprintIssues(bp, { allowedWebUrls: [webUrl] })).toEqual([])
    expect(parseBlueprint(bp, { allowedWebUrls: [webUrl] }).status).toBe('draft')
    expect(blueprintIssues(bp, { allowedWebUrls: [] }).some((issue) => issue.includes('未获批准'))).toBe(true)
  })

  it('时间占比合计不是 100% 会被拒绝', () => {
    const bp = baseBlueprint()
    bp.nodes[2]!.timeShare = 50
    expect(blueprintIssues(bp, { allowedWebUrls: [webUrl] }).some((issue) => issue.includes('合计为 90%'))).toBe(true)
  })

  it('先修有环、悬空先修、自己先修都会被指出', () => {
    const bp = baseBlueprint()
    bp.nodes[2]!.prereqIds = ['p1', 'p2']
    bp.nodes[3]!.prereqIds = ['p1', 'ghost']
    const issues = blueprintIssues(bp, { allowedWebUrls: [webUrl] })
    expect(issues.some((issue) => issue.includes('先修关系存在环'))).toBe(true)
    expect(issues.some((issue) => issue.includes('先修节点不存在：ghost'))).toBe(true)
    expect(issues.some((issue) => issue.includes('不能把自己列为先修'))).toBe(true)
  })

  it('缺少任一维度、AI 推测标成高置信度、没有来源都会被拒绝', () => {
    const bp = baseBlueprint()
    bp.nodes[2]!.weightBasis.factors = bp.nodes[2]!.weightBasis.factors.filter((factorItem) => factorItem.dimension !== 'examData')
    bp.nodes[3]!.weightBasis.factors = factors('ai-inferred', 'high')
    bp.nodes[2]!.sources = []
    const issues = blueprintIssues(bp, { allowedWebUrls: [webUrl] })
    expect(issues.some((issue) => issue.includes('缺少「考纲/考试数据」'))).toBe(true)
    expect(issues.some((issue) => issue.includes('AI 推断依据不能标为高置信度'))).toBe(true)
    expect(issues.some((issue) => issue.includes('没有来源'))).toBe(true)
  })

  it('传了已上传资料名时，material/syllabus/exam 来源不能编造出处', () => {
    const bp = baseBlueprint()
    bp.nodes[2]!.sources = [{ kind: 'material', ref: '不存在的书 第 99 页', confidence: 'high' }]
    expect(blueprintIssues(bp, { allowedWebUrls: [webUrl], allowedMaterialNames: [materialName] }).some((issue) => issue.includes('不是已上传资料名'))).toBe(true)
    expect(blueprintIssues(baseBlueprint(), { allowedWebUrls: [webUrl], allowedMaterialNames: [materialName] })).toEqual([])
  })

  it('资料体检必须逐一覆盖输入资料，不能虚构不存在的资料', () => {
    const raw = {
      summary: '资料整体可读，缺少往年真题。',
      materials: [{ name: materialName, role: 'syllabus', readable: true, coverage: '覆盖第 1–3 章' }],
      gaps: [{ description: '缺少往年真题', impact: '影响 examData 权重判断', options: ['add-material', 'approve-web-research', 'continue-with-current'] }],
    }
    expect(parseAudit(raw, [materialName]).gaps).toHaveLength(1)
    expect(() => parseAudit({ ...raw, materials: [{ ...raw.materials[0]!, name: '不存在的资料.pdf' }] }, [materialName])).toThrow(/未上传|没有覆盖/)
  })
})

describe('路线排序（只依据已确认蓝图）', () => {
  it('先修优先；同一批可学的按 A→B→C→D；时长按建议时间占比折算', () => {
    const bp = baseBlueprint()
    bp.status = 'confirmed'
    const route = buildRoute(bp)
    const ordered = route.flatMap((module) => module.lessons.map((lesson) => lesson.nodeIds[0]))
    expect(ordered).toEqual(['p1', 'p2'])
    const lessons = route.flatMap((module) => module.lessons)
    expect(lessons.map((lesson) => lesson.weight)).toEqual(['A', 'B'])
    expect(lessons.reduce((sum, lesson) => sum + lesson.minutes, 0)).toBeGreaterThan(0)
    expect(lessons[0]!.minutes).toBeGreaterThan(lessons[1]!.minutes)
  })

  it('没有先修约束时 A 排在 D 前面', () => {
    const bp = baseBlueprint()
    bp.nodes = [
      { ...node('d1', '发展史', 'point', 'D', 20, null, []) },
      { ...node('a1', '核心原理', 'point', 'A', 80, null, []) },
    ]
    const ordered = buildRoute(bp).flatMap((module) => module.lessons.map((lesson) => lesson.nodeIds[0]))
    expect(ordered).toEqual(['a1', 'd1'])
  })

  it('章节可整章手动排序，章节内知识点与权重点不变，跨章先修仍优先', () => {
    const bp = baseBlueprint()
    bp.topic = '章节排序测试'
    bp.nodes = [
      node('m1', '函数基础', 'module', 'A', 0, null, []),
      node('l1', '函数', 'lesson', 'A', 0, 'm1', []),
      node('p1', '函数概念', 'point', 'A', 40, 'l1', []),
      node('p2', '基本初等函数', 'point', 'B', 20, 'l1', ['p1']),
      node('m2', '三角函数', 'module', 'A', 0, null, []),
      node('l2', '三角', 'lesson', 'A', 0, 'm2', []),
      node('p3', '三角基础', 'point', 'B', 20, 'l2', ['p1']),
      node('m3', '导数', 'module', 'A', 0, null, []),
      node('l3', '导数', 'lesson', 'A', 0, 'm3', []),
      node('p4', '导数运算', 'point', 'A', 20, 'l3', ['p2']),
    ]
    const before = structuredClone(bp)
    expect(chaptersOf(bp).map((chapter) => [chapter.id, chapter.pointCount])).toEqual([['m1', 2], ['m2', 1], ['m3', 1]])
    expect(suggestedChapterOrder(bp)).toEqual(['m1', 'm2', 'm3'])
    expect(chapterOrderIssues(bp, ['m1', 'm3', 'm2'])).toEqual([])
    expect(chapterOrderIssues(bp, ['m3', 'm1', 'm2']).some((issue) => issue.includes('函数基础') && issue.includes('必须排在'))).toBe(true)
    expect(effectiveChapterOrder(bp, ['m3', 'm1', 'm2'])).toEqual(['m1', 'm2', 'm3'])

    const auto = buildRoute(bp)
    expect(auto.map((module) => module.moduleTitle)).toEqual(['函数基础', '三角函数', '导数'])
    expect(auto.flatMap((module) => module.lessons.map((lesson) => lesson.nodeIds[0]))).toEqual(['p1', 'p2', 'p3', 'p4'])

    const manual = buildRoute(bp, 600, 60, ['m1', 'm3', 'm2'])
    expect(manual.map((module) => module.moduleTitle)).toEqual(['函数基础', '导数', '三角函数'])
    expect(manual.flatMap((module) => module.lessons.map((lesson) => lesson.nodeIds[0]))).toEqual(['p1', 'p2', 'p4', 'p3'])
    expect(manual.flatMap((module) => module.lessons).find((lesson) => lesson.nodeIds[0] === 'p4')).toMatchObject({ title: '导数 · 导数运算', weight: 'A', minutes: 120 })
    expect(bp).toEqual(before)
    expect(nodesByChapterOrder(bp, ['m1', 'm3', 'm2']).filter((one) => one.kind === 'module').map((one) => one.id)).toEqual(['m1', 'm3', 'm2'])
    expect(chapterLinksOf(bp).map((link) => `${link.fromChapterId}->${link.toChapterId}`)).toEqual(['m1->m2', 'm1->m3'])
  })

  it('把可用时间文字折算为排课预算', () => {
    expect(scheduleBudget('每天2小时')).toEqual({ totalMinutes: 600, minutesPerDay: 120 })
    expect(scheduleBudget('每天1小时，共3周')).toEqual({ totalMinutes: 1260, minutesPerDay: 60 })
    expect(scheduleBudget('每周10小时，共3周')).toEqual({ totalMinutes: 1800, minutesPerDay: 86 })
    expect(scheduleBudget('每天30分钟，共2个月')).toEqual({ totalMinutes: 1800, minutesPerDay: 30 })
    expect(scheduleBudget('每天1.5小时，共10天')).toEqual({ totalMinutes: 900, minutesPerDay: 90 })
    expect(scheduleBudget('无')).toEqual({ totalMinutes: 600, minutesPerDay: 60 })
  })

  it('路线按学习目标里填写的可用时间计算分钟数和学习日', () => {
    const bp = baseBlueprint()
    bp.status = 'confirmed'
    const design: AdvancedDesign = {
      id: 'a1', topic: '机器学习', kind: 'long', locale: 'zh', createdAt: '', updatedAt: '', stage: 'confirmed',
      materials: [], gaps: [], research: [], blueprint: bp, appliedBlueprint: bp,
      intake: { foundation: '零基础', goal: '理解', timeAvailable: '每天2小时' },
    }
    const lessons = buildRouteForDesign(design, bp).flatMap((module) => module.lessons)
    expect(lessons.reduce((sum, lesson) => sum + lesson.minutes, 0)).toBe(600)
    expect(lessons[1]?.day).toBe(4)
  })
})

describe('联网补查计划', () => {
  it('只生成计划，检索词来自课程主题与固定后缀，长度受限', () => {
    const plan = researchPlanBody({ topic: '  机器学习\n考试  ', kind: 'review' })
    expect(plan.queries.length).toBe(2)
    expect(plan.queries.every((query) => query.includes('机器学习 考试'))).toBe(true)
    expect(plan.estimatedCalls).toBe(5)
    expect(plan.contentToSend).toContain('不会发送你的资料全文')
    expect(researchPlanBody({ topic: '临床医学基础', kind: 'long' }).sites.join('、')).toContain('WHO')
    expect(researchPlanBody({ topic: '操作系统', kind: 'long' }).sites.join('、')).toContain('ACM/IEEE')
  })

  it('已确认权重可以组成给原有课程/白板的只读上下文', () => {
    const bp = baseBlueprint()
    bp.status = 'confirmed'
    const design: AdvancedDesign = {
      id: 'a1', topic: '机器学习', kind: 'long', locale: 'zh', createdAt: '', updatedAt: '', stage: 'confirmed',
      materials: [], gaps: [], research: [], blueprint: bp, appliedBlueprint: bp, linkedSessionId: 's1',
    }
    const text = weightsContextOf(design)
    expect(text).toContain('[Advanced Blueprint Weights]')
    expect(text).toContain('[A] 梯度下降')
    expect(text).toContain('建议时间占比 60%')
    expect(text).toContain('not an upper limit on answer depth')
    expect(text).toContain('explicitly asks for a detailed explanation')
    expect(text).toContain('never shorten, skip, or refuse because of its weight')
    expect(weightsContextOf({ ...design, linkedSessionId: undefined })).toBe('')
    expect(weightsContextOf({ ...design, linkPolicy: 'advanced' })).toContain('treat the confirmed advanced design as authoritative')
    expect(weightsContextOf({ ...design, linkPolicy: 'existing' })).toContain('keep the existing course authoritative')
  })

  it('绑定前检测主题、学法、基础、目标与已有排课的矛盾', () => {
    const bp = baseBlueprint()
    bp.status = 'confirmed'
    const design: AdvancedDesign = {
      id: 'a1', topic: '机器学习', kind: 'long', locale: 'zh', createdAt: '', updatedAt: '', stage: 'confirmed',
      materials: [], gaps: [], research: [], blueprint: bp, appliedBlueprint: bp,
      intake: { foundation: '零基础', goal: '想考试拿高分', timeAvailable: '每天 2 小时' },
      route: [{ moduleTitle: '模块', lessons: [{ title: '梯度下降', nodeIds: ['p1'], weight: 'A', minutes: 60, day: 1 }] }],
    }
    const course = {
      topic: '线性代数', kind: 'review', locale: 'zh', createdAt: '', rounds: [], lastLesson: 1,
      basics: [{ question: '学过吗', answer: '学过，有基础' }, { question: '为什么学', answer: '只是兴趣了解' }],
      plan: { rev: 1, note: '', by: 'tutor', lessons: [{ id: 'l1', kind: 'lesson', title: '行列式', goal: '', points: [], minutes: 30, day: 1 }] },
    } as unknown as Course
    const ids = detectLinkConflicts(design, course).map((one) => one.id)
    expect(ids).toEqual(expect.arrayContaining(['topic', 'kind', 'foundation', 'goal', 'route']))
    expect(detectLinkConflicts(design, undefined)).toEqual([])
  })
})

function call(handler: ReturnType<typeof createAdvancedHandler>, path: string, body?: unknown) {
  return (async () => {
    const req = Object.assign(Readable.from(body === undefined ? [] : [Buffer.from(JSON.stringify(body))]), {
      method: body === undefined ? 'GET' : 'POST', url: `/diagnostic-tutor/advanced${path}`, headers: {},
    })
    const res = {
      statusCode: 200, text: '', setHeader() { /* headers not asserted */ },
      end(text: string) { this.text = text },
    }
    await handler(req as unknown as IncomingMessage, res as unknown as ServerResponse, {})
    return { status: res.statusCode, body: JSON.parse(res.text || '{}') as Record<string, unknown> }
  })()
}

describe('增强设计 HTTP 完整流程', () => {
  it('不点面板不会调用模型或联网；资料体检→缺口→确认后才补查→蓝图→确认后才排课→编辑/重排/撤销', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dsh-grind-advanced-'))
    dirs.push(dir)
    const store = await openAdvancedStore(dir)
    let searchCalls = 0
    let modelCalls = 0
    let blueprintCalls = 0
    const ask: AdvancedAsk = async ({ system }) => {
      modelCalls += 1
      if (system.includes('资料体检员')) {
        return {
          tokens: 10,
          text: JSON.stringify({
            summary: '考纲可读，但缺少往年真题。',
            materials: [{ name: materialName, role: 'syllabus', readable: true, coverage: '覆盖表示学习与梯度下降' }],
            gaps: [{ description: '缺少往年真题', impact: '影响 examData 维度的权重判断', options: ['add-material', 'approve-web-research', 'continue-with-current'] }],
          }),
        }
      }
      blueprintCalls += 1
      const bp = baseBlueprint()
      // 第二次生成故意给出不同的 p1 权重，验证不会静默覆盖用户手改。
      if (blueprintCalls > 1) bp.nodes[2]!.weight = 'D'
      return { tokens: 20, text: JSON.stringify(bp) }
    }
    const web: AdvancedWeb = {
      ready: vi.fn(async () => true),
      search: vi.fn(async (query: string): Promise<ResearchResult[]> => {
        searchCalls += 1
        return [{ query, title: 'Example 课程大纲', url: webUrl, institution: 'example.edu', date: '2026-12-29', snippet: '官方课程大纲摘要' }]
      }),
    }
    const handler = createAdvancedHandler({ store, ask, web })

    // 打开面板前：不初始化任何设计、不调用模型、不搜索。
    expect(await call(handler, '/designs')).toMatchObject({ status: 200, body: { ok: true, designs: [] } })
    expect(modelCalls).toBe(0)
    expect(searchCalls).toBe(0)
    // 尚未保存任何设计时，连文件都还没创建；更不会写旧课程/进度/小测。
    expect((await readdir(dir))).toEqual([])

    // 新建设计只保存主题与学法，不调模型、不联网。
    const created = await call(handler, '/create', { topic: '机器学习', kind: 'short' })
    expect(created.status).toBe(200)
    const designId = (created.body.design as { id: string }).id
    expect(created.body.design).toMatchObject({ stage: 'materials', materials: [] })
    expect(modelCalls).toBe(0)
    expect(searchCalls).toBe(0)

    // 上传文本资料。
    const materialAdd = await call(handler, '/material', { designId, name: materialName, text: '第一章 表示学习\n梯度下降是优化方法。' })
    expect(materialAdd.status).toBe(200)
    expect(modelCalls).toBe(0)

    // 资料体检（UI 已在点击前确认）。得到缺口，未确认前不联网。
    const audited = await call(handler, '/audit', { designId })
    expect(audited.status).toBe(200)
    expect(modelCalls).toBe(1)
    expect(audited.body.design).toMatchObject({ stage: 'gaps' })
    const gaps = (audited.body.design as { gaps: { id: string; status: string; options: string[] }[] }).gaps
    expect(gaps).toHaveLength(1)
    expect(gaps[0]!.options).toEqual(['add-material', 'approve-web-research', 'continue-with-current'])

    // 授权联网补查只会生成计划；取消不会联网。
    const planned = await call(handler, '/gap', { designId, gapId: gaps[0]!.id, choice: 'approve-web-research' })
    expect(planned.status).toBe(200)
    expect(planned.body.design).toMatchObject({ stage: 'research' })
    expect(searchCalls).toBe(0)
    const planId = (planned.body.design as { research: { plan: { id: string } }[] }).research[0]!.plan.id
    const cancelled = await call(handler, '/research', { designId, planId, approve: false })
    expect(cancelled.status).toBe(200)
    expect(searchCalls).toBe(0)
    expect((cancelled.body.design as { stage: string; gaps: { status: string }[] }).stage).toBe('gaps')
    expect((cancelled.body.design as { gaps: { status: string }[] }).gaps[0]!.status).toBe('pending')

    // 再次授权并确认后才真正搜索，结果带 URL/机构/日期/摘录。
    const plannedAgain = await call(handler, '/gap', { designId, gapId: gaps[0]!.id, choice: 'approve-web-research' })
    const planId2 = (plannedAgain.body.design as { research: { plan: { id: string } }[] }).research.at(-1)!.plan.id
    const researched = await call(handler, '/research', { designId, planId: planId2, approve: true })
    expect(researched.status).toBe(200)
    expect(searchCalls).toBeGreaterThan(0)
    expect(researched.body.design).toMatchObject({ stage: 'intake' })
    expect((researched.body.design as { gaps: { status: string }[] }).gaps[0]!.status).toBe('resolved')
    const results = (researched.body.design as { research: { results: ResearchResult[]; status: string }[] }).research.at(-1)!
    expect(results.status).toBe('done')
    expect(results.results[0]).toMatchObject({ url: webUrl, institution: 'example.edu', date: '2026-12-29' })

    // 填写学习目标。
    const intake = { foundation: '零基础', goal: '理解核心概念', timeAvailable: '每天 1 小时，共 2 周' }
    expect((await call(handler, '/intake', { designId, intake })).status).toBe(200)

    // 生成蓝图：此时只有草稿，绝不能已有路线。
    const bpReply = await call(handler, '/blueprint', { designId })
    expect(bpReply.status).toBe(200)
    const afterBlueprint = bpReply.body.design as { stage: string; blueprint: Blueprint; route?: unknown; originalBlueprint: Blueprint }
    expect(afterBlueprint.stage).toBe('blueprint')
    expect(afterBlueprint.blueprint.status).toBe('draft')
    expect(afterBlueprint.route).toBeUndefined()
    expect(afterBlueprint.originalBlueprint.nodes.map((one) => one.id)).toEqual(['m1', 'l1', 'p1', 'p2'])

    // 未确认前不能重排，也不能通过编辑偷偷生成路线。
    const earlyReplan = await call(handler, '/blueprint/replan', { designId })
    expect(earlyReplan.status).toBe(409)
    const unconfirmedEdit = await call(handler, '/blueprint/edit', { designId, nodeId: 'p1', weight: 'A', timeShare: 60, prereqIds: [], note: '老师说这里必考' })
    expect(unconfirmedEdit.status).toBe(200)
    const afterUnconfirmedEdit = (await call(handler, `/design?id=${designId}`)).body.design as { route?: unknown }
    expect(afterUnconfirmedEdit.route).toBeUndefined()

    // 不合法的时间占比合计：拒绝保存，设计保持原值。
    const badEdit = await call(handler, '/blueprint/edit', { designId, nodeId: 'p1', weight: 'A', timeShare: 50, prereqIds: [] })
    expect(badEdit.status).toBe(422)
    const afterBadEdit = (await call(handler, `/design?id=${designId}`)).body.design as { blueprint: Blueprint }
    expect(afterBadEdit.blueprint.nodes.find((one) => one.id === 'p1')?.timeShare).toBe(60)

    // 确认后才生成路线。
    const confirmed = await call(handler, '/confirm', { designId })
    expect(confirmed.status).toBe(200)
    const confirmedDesign = confirmed.body.design as { stage: string; blueprint: Blueprint; appliedBlueprint: Blueprint; route: { lessons: { nodeIds: string[]; weight: string }[] }[]; routeStale?: boolean }
    expect(confirmedDesign.stage).toBe('confirmed')
    expect(confirmedDesign.blueprint.status).toBe('confirmed')
    expect(confirmedDesign.appliedBlueprint.nodes.find((one) => one.id === 'p1')?.weight).toBe('A')
    expect(confirmedDesign.routeStale).toBeFalsy()
    expect(confirmedDesign.route.flatMap((module) => module.lessons.map((lesson) => lesson.nodeIds[0]))).toEqual(['p1', 'p2'])
    expect(confirmedDesign.route.flatMap((module) => module.lessons).find((lesson) => lesson.nodeIds[0] === 'p1')!.weight).toBe('A')

    // 章节排序：保存整章顺序；不存在的章节会被拒绝。
    const chapterSaved = await call(handler, '/chapter-order', { designId, order: ['m1'] })
    expect(chapterSaved.status).toBe(200)
    expect((chapterSaved.body.design as { chapterOrder: string[] }).chapterOrder).toEqual(['m1'])
    const badChapter = await call(handler, '/chapter-order', { designId, order: ['m1', 'ghost'] })
    expect(badChapter.status).toBe(422)
    expect((badChapter.body.error as { code: string }).code).toBe('invalid-chapter-order')

    // 已确认后再编辑：路线标为可能过时，旧路线保留；按新权重重排后更新。
    const edited = await call(handler, '/blueprint/edit', { designId, nodeId: 'p1', weight: 'C', timeShare: 60, prereqIds: [], note: '先了解即可' })
    expect(edited.status).toBe(200)
    expect((edited.body.design as { routeStale: boolean }).routeStale).toBe(true)
    expect((edited.body.design as { blueprint: { nodes: { userEdited?: boolean }[] } }).blueprint.nodes[2]!.userEdited).toBe(true)
    // 只改权重显示不会改变已经生效给绑定课程/白板的权重快照，直到按新权重重排。
    expect((edited.body.design as { appliedBlueprint: Blueprint }).appliedBlueprint.nodes[2]!.weight).toBe('A')
    const replanned = await call(handler, '/blueprint/replan', { designId })
    expect(replanned.status).toBe(200)
    expect((replanned.body.design as { routeStale: boolean }).routeStale).toBe(false)
    expect((replanned.body.design as { appliedBlueprint: Blueprint }).appliedBlueprint.nodes[2]!.weight).toBe('C')
    expect((replanned.body.design as { route: { lessons: { nodeIds: string[]; weight: string }[] }[] }).route.flatMap((module) => module.lessons).find((lesson) => lesson.nodeIds[0] === 'p1')!.weight).toBe('C')

    // 重新生成不能覆盖用户手改：模型再次给 p1=D，但用户已改 C，结果保持 C 且 userEdited=true。
    const regenerated = await call(handler, '/blueprint', { designId })
    expect(regenerated.status).toBe(200)
    const regeneratedDesign = regenerated.body.design as { blueprint: Blueprint; originalBlueprint: Blueprint; history: Blueprint[]; route?: unknown; stage: string; routeStale?: boolean }
    expect(regeneratedDesign.blueprint.nodes[2]).toMatchObject({ id: 'p1', weight: 'C', userEdited: true })
    expect(regeneratedDesign.originalBlueprint.nodes[2]!.weight).toBe('A') // 第一次生成后保存的 AI 原建议
    expect(regeneratedDesign.history.length).toBeGreaterThan(0)
    expect(regeneratedDesign.stage).toBe('blueprint')
    expect(regeneratedDesign.blueprint.status).toBe('draft')

    // 撤销恢复到上一次蓝图。
    const undone = await call(handler, '/blueprint/undo', { designId })
    expect(undone.status).toBe(200)
    expect((undone.body.design as { history: Blueprint[] }).history.length).toBe(regeneratedDesign.history.length - 1)

    // 独立存储：重新打开后设计还在，并且只读自己的文件。
    await store.close()
    const reopened = await openAdvancedStore(dir)
    const saved = reopened.get(designId)
    expect(saved?.topic).toBe('机器学习')
    expect(saved?.materials[0]?.name).toBe(materialName)
    expect(saved?.research.at(-1)?.results[0]?.url).toBe(webUrl)
    expect((await readdir(dir)).filter((name) => name.includes('advanced'))).toEqual(['advanced.json'])
    await reopened.close()
  })

  it('网页搜索不可用时不会偷偷改用别的服务，明确返回 web-unavailable', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dsh-grind-advanced-'))
    dirs.push(dir)
    const store = await openAdvancedStore(dir)
    const ask: AdvancedAsk = async () => ({ tokens: 1, text: JSON.stringify({
      summary: '缺少考纲。', materials: [{ name: 'notes.txt', role: 'notes', readable: true, coverage: '第一章' }],
      gaps: [{ description: '缺少考纲', impact: '影响权重', options: ['add-material', 'approve-web-research', 'continue-with-current'] }],
    }) })
    const search = vi.fn<AdvancedWeb['search']>(async () => [])
    const handler = createAdvancedHandler({ store, ask, web: { ready: async () => false, search } })
    const created = await call(handler, '/create', { topic: '线性代数', kind: 'review' })
    const designId = (created.body.design as { id: string }).id
    await call(handler, '/material', { designId, name: 'notes.txt', text: '第一章 行列式' })
    const audited = await call(handler, '/audit', { designId })
    const gapId = (audited.body.design as { gaps: { id: string }[] }).gaps[0]!.id
    const planned = await call(handler, '/gap', { designId, gapId, choice: 'approve-web-research' })
    const planId = (planned.body.design as { research: { plan: { id: string } }[] }).research[0]!.plan.id
    const denied = await call(handler, '/research', { designId, planId, approve: true })
    expect(denied.status).toBe(503)
    expect((denied.body.error as { code: string }).code).toBe('web-unavailable')
    expect(search).not.toHaveBeenCalled()
    await store.close()
  })

  it('没有上传任何资料也能直接生成联网补查计划，确认搜索后凭联网结果生成蓝图', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'dsh-grind-advanced-'))
    dirs.push(dir)
    const store = await openAdvancedStore(dir)
    const webOnlyBlueprint = (): Blueprint => {
      const bp = baseBlueprint()
      bp.nodes = bp.nodes.map((one) => ({
        ...one, weightBasis: { factors: factors('web', 'medium') },
        sources: [{ kind: 'web', ref: '课程大纲', url: webUrl, title: '课程大纲', accessedAt: '2026-12-29', confidence: 'medium' }],
        confidence: 'medium', origin: 'web',
      }))
      return bp
    }
    let modelCalls = 0
    let searchCalls = 0
    const ask: AdvancedAsk = async () => { modelCalls += 1; return { tokens: 1, text: JSON.stringify(webOnlyBlueprint()) } }
    const web: AdvancedWeb = { ready: async () => true, search: vi.fn(async (query: string) => { searchCalls += 1; return [{ query, title: '课程大纲', url: webUrl, institution: 'example.edu', date: '2026-12-29', snippet: '官方课程大纲摘要' }] }) }
    const handler = createAdvancedHandler({ store, ask, web })
    const created = await call(handler, '/create', { topic: '机器学习', kind: 'short' })
    const designId = (created.body.design as { id: string }).id
    const planned = await call(handler, '/research/plan', { designId })
    expect(planned.status).toBe(200)
    expect(planned.body.design).toMatchObject({ stage: 'research' })
    expect((planned.body.design as { materials: unknown[]; gaps: { id: string; status: string }[] }).materials).toEqual([])
    expect((planned.body.design as { gaps: { id: string; status: string }[] }).gaps[0]!.id).toBe('direct')
    expect(modelCalls).toBe(0)
    expect(searchCalls).toBe(0)
    const planId = (planned.body.design as { research: { plan: { id: string } }[] }).research[0]!.plan.id
    const researched = await call(handler, '/research', { designId, planId, approve: true })
    expect(researched.status).toBe(200)
    expect(searchCalls).toBeGreaterThan(0)
    expect(researched.body.design).toMatchObject({ stage: 'intake' })
    await call(handler, '/intake', { designId, intake: { foundation: '零基础', goal: '理解核心概念', timeAvailable: '每天 1 小时' } })
    const bp = await call(handler, '/blueprint', { designId })
    expect(bp.status).toBe(200)
    expect((bp.body.design as { blueprint: Blueprint }).blueprint.status).toBe('draft')
    const confirmed = await call(handler, '/confirm', { designId })
    expect(confirmed.status).toBe(200)
    expect((confirmed.body.design as { route?: unknown[] }).route?.length).toBeGreaterThan(0)
    await store.close()
  })
})
