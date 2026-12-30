/**
 * 「深度学习设计（可选）」独立 HTTP 接口：/diagnostic-tutor/advanced*
 *
 * 隔离原则：旧课程/进度/小测/回顾的接口与存储一行不改；只有用户在主页底部点开面板、
 * 再点某个需要模型的按钮并确认后，才会走到模型或联网调用。
 */
import { randomBytes } from 'node:crypto'
import type { ServerResponse } from 'node:http'
import {
  ADVANCED_MAX_MATERIALS,
  AdvancedError,
  BlueprintInvalidError,
  allowedWebUrls,
  blueprintIssues,
  buildRouteForDesign,
  chapterOrderIssues,
  normalizeBlueprint,
  researchPlanBody,
} from '../../model/advanced.js'
import type { AdvancedDesign, AdvancedGap, Blueprint, GapResolution, ResearchRecord } from '../../model/advanced.js'
import type { BookSide } from '../book/mount.js'
import type { WebServerLike } from '../http.js'
import type { CourseStore } from '../course/store.js'
import { guarded } from '../trust-fence.js'
import { extractBookText, shelfBooks } from './books.js'
import { detectLinkConflicts } from './conflicts.js'
import { prepareEnhancedCourse, progressOfCourse, syncEnhancedCourse } from './course-bridge.js'
import { ALL_GAP_OPTIONS, invalidateAfterMaterialChange, settleGapStage } from './flow.js'
import { auditWithRepair, blueprintWithRepair, errorText } from './generation.js'
import { ChapterOrderBody, CreateBody, EditBody, fail, FromBookBody, GapBody, IntakeBody, LinkBody, MaterialBody, MaterialRemoveBody, parseOrThrow, readBody, ResearchBody, send, Session, StartCourseBody } from './io.js'
import type { AdvancedAsk } from './model.js'
import { createDirectResearchPlan, performResearch } from './research.js'
import type { AdvancedStore } from './store.js'
import type { AdvancedWeb } from './web.js'
export const ADVANCED_PREFIX = '/diagnostic-tutor/advanced'
export interface AdvancedHttpDeps {
  readonly store: AdvancedStore
  readonly ask: AdvancedAsk
  readonly web: AdvancedWeb
  readonly shelf?: BookSide | undefined
  readonly courses?: CourseStore | undefined
  readonly now?: () => Date
  readonly log?: (message: string) => void
}
export function createAdvancedHandler(deps: AdvancedHttpDeps): ReturnType<typeof guarded> {
  const { store, ask, web } = deps
  const nowIso = (): string => (deps.now?.() ?? new Date()).toISOString()
  const log = deps.log ?? (() => undefined)
  const running = new Map<string, AbortController>()
  const exclusive = async <T>(id: string, work: (signal: AbortSignal) => Promise<T>): Promise<T> => {
    if (running.has(id)) throw new AdvancedError('busy', '这个设计正在生成中，请稍候，不要重复点击。', 409)
    const controller = new AbortController()
    running.set(id, controller)
    try { return await work(AbortSignal.any([controller.signal, AbortSignal.timeout(360_000)])) } finally {
      if (running.get(id) === controller) running.delete(id)
    }
  }
  const designOf = (id: string): AdvancedDesign => {
    const design = store.get(id)
    if (!design) throw new AdvancedError('not-found', '找不到这个设计，可能已被删除。', 404)
    return design
  }
  const success = async (res: ServerResponse, design: AdvancedDesign): Promise<void> => {
    await store.save(design)
    send(res, 200, { ok: true, design })
  }
  return guarded(async (req, res) => {
    try {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1')
      const route = `${req.method ?? 'GET'} ${url.pathname.replace(ADVANCED_PREFIX, '')}`
      if (route === 'GET /designs') return send(res, 200, { ok: true, designs: store.list() })
      if (route === 'GET /books') return send(res, 200, { ok: true, books: await shelfBooks(deps.shelf) })
      if (route === 'POST /cancel') { const parsed = parseOrThrow(Session, await readBody(req), 'expected {designId}'); const controller = running.get(parsed.designId); controller?.abort(); return send(res, 200, { ok: true, cancelled: controller !== undefined }) }
      if (route === 'POST /create') { const parsed = parseOrThrow(CreateBody, await readBody(req), 'expected {topic, kind, locale?}'); const design = await store.create(parsed.topic, parsed.kind, parsed.locale ?? 'zh'); return send(res, 200, { ok: true, design }) }
      if (route === 'GET /design') { const query = parseOrThrow(Session.pick({ designId: true }), { designId: url.searchParams.get('id') ?? '' }, 'id is required'); const design = designOf(query.designId); return send(res, 200, { ok: true, design }) }
      if (route === 'POST /remove-design') { const parsed = parseOrThrow(Session, await readBody(req), 'expected {designId}'); const removed = await store.remove(parsed.designId); return send(res, 200, { ok: true, removed }) }
      if (route === 'POST /material') {
        const parsed = parseOrThrow(MaterialBody, await readBody(req), 'expected {designId, name, text}')
        const design = designOf(parsed.designId)
        if (design.materials.length >= ADVANCED_MAX_MATERIALS) {
          throw new AdvancedError('too-many-materials', `一个设计最多上传 ${ADVANCED_MAX_MATERIALS} 份资料。`, 409)
        }
        // 同名资料自动加序号，保证模型能逐份对应。
        let name = parsed.name.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 260) || '未命名资料'
        if (design.materials.some((material) => material.name === name)) {
          let n = 2
          while (design.materials.some((material) => material.name === `${name} (${n})`)) n += 1
          name = `${name} (${n})`
        }
        design.materials.push({
          id: `m${randomBytes(4).toString('hex')}`, name, role: parsed.role ?? 'auto', text: parsed.text, chars: parsed.text.length, addedAt: nowIso(),
        })
        invalidateAfterMaterialChange(design)
        return await success(res, design)
      }
      if (route === 'POST /material/remove') { const parsed = parseOrThrow(MaterialRemoveBody, await readBody(req), 'expected {designId, materialId}'); const design = designOf(parsed.designId); if (!design.materials.some((material) => material.id === parsed.materialId)) throw new AdvancedError('not-found', '这份资料不在此设计中。', 404); design.materials = design.materials.filter((material) => material.id !== parsed.materialId); invalidateAfterMaterialChange(design); return await success(res, design) }
      if (route === 'POST /material/from-book') {
        const parsed = parseOrThrow(FromBookBody, await readBody(req), 'expected {designId, bookId, role?, ocr?}')
        const design = designOf(parsed.designId)
        if (design.materials.length >= ADVANCED_MAX_MATERIALS) throw new AdvancedError('too-many-materials', `一个设计最多上传 ${ADVANCED_MAX_MATERIALS} 份资料。`, 409)
        return await exclusive(design.id, async (signal) => {
          const imported = await extractBookText(deps.shelf, parsed.bookId, parsed.ocr === true, signal)
          let name = imported.name.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 260) || '未命名资料'
          if (design.materials.some((material) => material.name === name)) {
            let n = 2
            while (design.materials.some((material) => material.name === `${name} (${n})`)) n += 1
            name = `${name} (${n})`
          }
          design.materials.push({ id: `m${randomBytes(4).toString('hex')}`, name, role: parsed.role ?? 'auto', text: imported.text, chars: imported.text.length, addedAt: nowIso() })
          invalidateAfterMaterialChange(design)
          await store.save(design)
          send(res, 200, { ok: true, design, info: imported.info })
        })
      }
      if (route === 'POST /audit') {
        const parsed = parseOrThrow(Session, await readBody(req), 'expected {designId}')
        const design = designOf(parsed.designId)
        if (design.materials.length === 0) throw new AdvancedError('materials-missing', '请先上传至少一份可读资料（TXT/Markdown/粘贴文本）。', 409)
        return await exclusive(design.id, async (signal) => {
          const audit = await auditWithRepair(design, ask, signal)
          design.audit = audit
          design.auditAt = nowIso()
          design.gaps = audit.gaps.map((gap, index): AdvancedGap => ({
            id: `g${index + 1}`, description: gap.description, impact: gap.impact, options: [...ALL_GAP_OPTIONS], status: 'pending', resolution: null,
          }))
          design.stage = design.gaps.length > 0 ? 'gaps' : 'intake'
          await store.save(design)
          send(res, 200, { ok: true, design })
        })
      }
      if (route === 'POST /gap') {
        const parsed = parseOrThrow(GapBody, await readBody(req), 'expected {designId, gapId, choice}')
        const design = designOf(parsed.designId)
        const gap = design.gaps.find((one) => one.id === parsed.gapId)
        if (!gap) throw new AdvancedError('not-found', '找不到这个资料缺口。', 404)
        if (gap.status === 'resolved') throw new AdvancedError('already-resolved', '这个问题已经处理过了。', 409)
        if (parsed.choice === 'add-material') {
          design.gaps = design.gaps.map((one) => one.id === gap.id ? { ...one, resolution: 'add-material' as GapResolution } : one)
          design.stage = 'materials'
          return await success(res, design)
        }
        if (parsed.choice === 'continue-with-current') {
          design.gaps = design.gaps.map((one) => one.id === gap.id ? { ...one, status: 'resolved' as const, resolution: 'continue-with-current' as GapResolution } : one)
          settleGapStage(design)
          return await success(res, design)
        }
        // approve-web-research：只生成并保存计划，绝不在这里联网。
        const existing = design.research.find((record) => record.plan.gapId === gap.id && record.status === 'pending' && !record.approved)
        if (!existing) {
          const body = researchPlanBody(design)
          if (body.queries.length === 0) throw new AdvancedError('invalid-input', '主题为空，无法生成搜索词。', 400)
          const record: ResearchRecord = {
            plan: { id: `r${randomBytes(4).toString('hex')}`, gapId: gap.id, createdAt: nowIso(), ...body }, approved: false, status: 'pending', results: [],
          }
          design.research.push(record)
        }
        design.gaps = design.gaps.map((one) => one.id === gap.id ? { ...one, resolution: 'web-research' as GapResolution } : one)
        design.stage = 'research'
        return await success(res, design)
      }
      if (route === 'POST /research') {
        const parsed = parseOrThrow(ResearchBody, await readBody(req), 'expected {designId, planId, approve}')
        const design = designOf(parsed.designId)
        const record = design.research.find((one) => one.plan.id === parsed.planId)
        if (!record) throw new AdvancedError('not-found', '找不到这个联网补查计划。', 404)
        if (!parsed.approve) {
          if (record.approved) throw new AdvancedError('conflict', '这个补查已经批准过了，不能撤销。', 409)
          record.approved = false
          record.status = 'declined'
          record.completedAt = nowIso()
          design.gaps = design.gaps.map((one) => one.id === record.plan.gapId && one.status === 'pending' ? { ...one, resolution: null } : one)
          settleGapStage(design)
          return await success(res, design)
        }
        if (record.status === 'done') return send(res, 200, { ok: true, design })
        if (record.status !== 'pending' || record.approved) throw new AdvancedError('conflict', '这个补查计划已经处理过，请重新发起。', 409)
        return await exclusive(design.id, async (signal) => {
          let ready = false
          try { ready = await web.ready() } catch { ready = false }
          if (!ready) throw new AdvancedError('web-unavailable', '当前没有可用的网页搜索：需要在 DSH 登录 DeepSeek 或配置 API Key，且网络可用。现在不会发起任何联网请求。', 503)
          record.approved = true
          const outcome = await performResearch(web, record, signal)
          record.completedAt = nowIso()
          if (outcome.cancelled) {
            record.approved = false
            record.status = 'declined'
            record.error = '已取消本次联网补查。'
            record.results = []
          } else if (outcome.results.length > 0) {
            record.results = outcome.results
            record.status = 'done'
            delete record.error
            design.gaps = design.gaps.map((one) => one.id === record.plan.gapId ? { ...one, status: 'resolved' as const, resolution: 'web-research' as GapResolution } : one)
          } else {
            record.results = []
            record.status = 'failed'
            record.error = outcome.error ?? '没有搜到可用结果；可以重试，或改为补充资料/按现有资料继续。'
          }
          settleGapStage(design)
          await store.save(design)
          send(res, 200, { ok: true, design })
        })
      }
      if (route === 'POST /research/plan') {
        const parsed = parseOrThrow(Session, await readBody(req), 'expected {designId}')
        const design = designOf(parsed.designId)
        createDirectResearchPlan(design, nowIso)
        return await success(res, design)
      }
      if (route === 'POST /intake') {
        const parsed = parseOrThrow(IntakeBody, await readBody(req), 'expected {designId, intake}')
        const design = designOf(parsed.designId)
        design.intake = parsed.intake
        if (!design.blueprint) design.stage = 'intake'
        return await success(res, design)
      }
      if (route === 'POST /link') {
        const parsed = parseOrThrow(LinkBody, await readBody(req), 'expected {designId, sessionId}')
        const design = designOf(parsed.designId)
        if (!design.blueprint || design.blueprint.status !== 'confirmed') throw new AdvancedError('not-confirmed', '请先确认权重蓝图，再把权重应用到原有课程/白板。', 409)
        const course = deps.courses?.view(parsed.sessionId)?.course
        const conflicts = detectLinkConflicts(design, course)
        if (conflicts.length > 0 && parsed.policy === undefined) throw new AdvancedError('link-conflicts', '检测到原课程与深度学习设计存在矛盾，请确认以哪边为准。', 409, conflicts)
        design.linkedSessionId = parsed.sessionId
        design.linkPolicy = conflicts.length > 0 ? parsed.policy : undefined
        design.linkConflicts = conflicts.length > 0 ? conflicts.map((one) => `${one.label}：设计「${one.advanced}」 vs 原课程「${one.existing}」`) : undefined
        return await success(res, design)
      }
      if (route === 'POST /link-check') {
        const parsed = parseOrThrow(LinkBody, await readBody(req), 'expected {designId, sessionId}')
        const design = designOf(parsed.designId)
        if (!design.blueprint || design.blueprint.status !== 'confirmed') throw new AdvancedError('not-confirmed', '请先确认权重蓝图，再检测与原课程的矛盾。', 409)
        const course = deps.courses?.view(parsed.sessionId)?.course
        return send(res, 200, { ok: true, conflicts: detectLinkConflicts(design, course), course: course ? { topic: course.topic, kind: course.kind } : null })
      }
      if (route === 'POST /start-course') {
        const parsed = parseOrThrow(StartCourseBody, await readBody(req), 'expected {designId, sessionId}'); const design = designOf(parsed.designId)
        await prepareEnhancedCourse(design, deps.courses, parsed.sessionId, nowIso); return await success(res, design)
      }
      if (route === 'GET /progress') { const parsed = parseOrThrow(Session.pick({ designId: true }), { designId: url.searchParams.get('id') ?? '' }, 'id is required'); return send(res, 200, { ok: true, ...progressOfCourse(deps.courses, designOf(parsed.designId)) }) }
      if (route === 'POST /blueprint') {
        const parsed = parseOrThrow(Session, await readBody(req), 'expected {designId}')
        const design = designOf(parsed.designId)
        return await exclusive(design.id, async (signal) => {
          const hasWeb = design.research.some((record) => record.approved && record.status === 'done' && record.results.length > 0)
          if (design.materials.length === 0 && !hasWeb) throw new AdvancedError('materials-missing', '请先上传至少一份资料，或完成一次经确认的联网补查。', 409)
          if (!design.intake) throw new AdvancedError('intake-missing', '请先填写学习目标、基础与可用时间。', 409)
          if (design.gaps.some((gap) => gap.status === 'pending')) throw new AdvancedError('gaps-pending', '还有资料缺口没有决定怎么处理，请先补充资料、授权补查或选择按现有资料继续。', 409)
          const previous = design.blueprint
          const generated = await blueprintWithRepair(design, ask, signal)
          // 重新生成时不能静默覆盖用户手动改过的字段。
          let merged: Blueprint = generated
          if (previous && previous.nodes.some((node) => node.userEdited)) {
            const previousById = new Map(previous.nodes.map((node) => [node.id, node]))
            const present = new Set(merged.nodes.map((node) => node.id))
            const nodes = merged.nodes.map((node) => {
              const old = previousById.get(node.id)
              if (!old?.userEdited) return node
              return {
                ...node, weight: old.weight, timeShare: old.timeShare, prereqIds: [...old.prereqIds], userEdited: true,
                ...(old.note === undefined ? {} : { note: old.note }), ...(old.gap === undefined ? {} : { gap: old.gap }),
              }
            })
            for (const old of previous.nodes) if (old.userEdited && !present.has(old.id)) nodes.push(old)
            merged = { ...merged, nodes }
            const issues = blueprintIssues(merged, { allowedWebUrls: allowedWebUrls(design) })
            if (issues.length > 0) throw new AdvancedError('edit-conflict', `重新生成的结果与你的手动修改冲突，未保存，原蓝图保持不变：${issues.join('；')}`, 409, issues)
          }
          if (previous) {
            design.history = [...(design.history ?? []), previous].slice(-20)
            if (!design.originalBlueprint) design.originalBlueprint = structuredClone(previous)
          } else {
            design.originalBlueprint = structuredClone(merged)
          }
          design.blueprint = merged
          design.stage = 'blueprint'
          if (design.route) design.routeStale = true
          await store.save(design)
          send(res, 200, { ok: true, design })
        })
      }
      if (route === 'POST /blueprint/edit') {
        const parsed = parseOrThrow(EditBody, await readBody(req), 'expected {designId, nodeId, weight, timeShare, prereqIds, note?}')
        const design = designOf(parsed.designId)
        return await exclusive(design.id, async () => {
          const current = design.blueprint
          if (!current) throw new AdvancedError('no-blueprint', '还没有可编辑的知识蓝图。', 409)
          const candidate = structuredClone(current)
          const node = candidate.nodes.find((one) => one.id === parsed.nodeId)
          if (!node) throw new AdvancedError('not-found', '找不到这个知识点。', 404)
          if (node.kind !== 'point') throw new AdvancedError('invalid-input', '只有知识点可以单独编辑权重/时间占比/先修关系；模块与课的权重、时间占比由下面知识点自动汇总。', 422)
          node.weight = parsed.weight
          node.timeShare = parsed.timeShare
          node.prereqIds = [...new Set(parsed.prereqIds)]
          node.userEdited = true
          if (parsed.note !== undefined) {
            const note = parsed.note.trim()
            if (note === '') delete node.note
            else node.note = note
          }
          const normalized = normalizeBlueprint(candidate)
          const issues = blueprintIssues(normalized, { allowedWebUrls: allowedWebUrls(design), allowedMaterialNames: design.materials.map((material) => material.name) })
          if (issues.length > 0) throw new AdvancedError('invalid-blueprint', `这次修改没有保存：${issues.join('；')}`, 422, issues)
          design.history = [...(design.history ?? []), structuredClone(current)].slice(-20)
          design.blueprint = normalized
          if (design.route) design.routeStale = true
          await store.save(design)
          send(res, 200, { ok: true, design })
        })
      }
      if (route === 'POST /blueprint/undo') {
        const parsed = parseOrThrow(Session, await readBody(req), 'expected {designId}')
        const design = designOf(parsed.designId)
        return await exclusive(design.id, async () => {
          const history = [...(design.history ?? [])]
          const previous = history.pop()
          if (!previous) throw new AdvancedError('nothing-to-undo', '没有可以撤销的修改。', 409)
          design.history = history
          design.blueprint = previous
          if (design.route) design.routeStale = true
          await store.save(design)
          send(res, 200, { ok: true, design })
        })
      }
      if (route === 'POST /chapter-order') {
        const parsed = parseOrThrow(ChapterOrderBody, await readBody(req), 'expected {designId, order}')
        const design = designOf(parsed.designId)
        return await exclusive(design.id, async () => {
          const blueprint = design.blueprint
          if (!blueprint) throw new AdvancedError('no-blueprint', '还没有知识蓝图，无法调整章节顺序。', 409)
          const issues = chapterOrderIssues(blueprint, parsed.order)
          if (issues.length > 0) throw new AdvancedError('invalid-chapter-order', `章节顺序没有保存：${issues.join('；')}`, 422, issues)
          design.chapterOrder = [...parsed.order]
          if (design.route && design.routeStale !== true) {
            design.route = buildRouteForDesign(design, blueprint)
            await syncEnhancedCourse(design, blueprint, design.route, deps.courses)
            design.routeStale = false
          }
          await store.save(design)
          send(res, 200, { ok: true, design })
        })
      }
      if (route === 'POST /blueprint/replan') {
        const parsed = parseOrThrow(Session, await readBody(req), 'expected {designId}')
        const design = designOf(parsed.designId)
        return await exclusive(design.id, async () => {
          const blueprint = design.blueprint
          if (!blueprint || !design.route) throw new AdvancedError('not-confirmed', '还没有已确认的课程路线，无法按新权重重排。请先确认权重。', 409)
          const issues = blueprintIssues(blueprint, { allowedWebUrls: allowedWebUrls(design) })
          if (issues.length > 0) throw new AdvancedError('invalid-blueprint', `当前蓝图不能重排：${issues.join('；')}`, 422, issues)
          const confirmed: Blueprint = { ...blueprint, status: 'confirmed' }
          design.blueprint = confirmed
          design.appliedBlueprint = confirmed
          design.route = buildRouteForDesign(design, confirmed)
          await syncEnhancedCourse(design, confirmed, design.route, deps.courses)
          design.routeStale = false
          design.stage = 'confirmed'
          await store.save(design)
          send(res, 200, { ok: true, design })
        })
      }
      if (route === 'POST /confirm') {
        const parsed = parseOrThrow(Session, await readBody(req), 'expected {designId}')
        const design = designOf(parsed.designId)
        return await exclusive(design.id, async () => {
          const blueprint = design.blueprint
          if (!blueprint) throw new AdvancedError('no-blueprint', '还没有知识蓝图，不能排课。', 409)
          if (design.gaps.some((gap) => gap.status === 'pending')) throw new AdvancedError('gaps-pending', '还有资料缺口未处理，不能排课。', 409)
          if (!design.intake) throw new AdvancedError('intake-missing', '请先填写学习目标等信息。', 409)
          const issues = blueprintIssues(blueprint, { allowedWebUrls: allowedWebUrls(design) })
          if (issues.length > 0) throw new AdvancedError('invalid-blueprint', `蓝图校验失败，不能排课：${issues.join('；')}`, 422, issues)
          const confirmed: Blueprint = { ...blueprint, status: 'confirmed' }
          design.blueprint = confirmed
          design.appliedBlueprint = confirmed
          design.route = buildRouteForDesign(design, confirmed)
          await syncEnhancedCourse(design, confirmed, design.route, deps.courses)
          design.routeStale = false
          design.stage = 'confirmed'
          await store.save(design)
          send(res, 200, { ok: true, design })
        })
      }
      return fail(res, 404, 'not-found', 'no such advanced route')
    } catch (error) {
      if (res.headersSent) return
      if (error instanceof AdvancedError) return fail(res, error.status, error.code, error.message, error.details)
      if (error instanceof BlueprintInvalidError) return fail(res, 422, 'invalid-blueprint', error.message, error.issues)
      log(`[diagnostic-tutor] advanced route failed: ${errorText(error)}`)
      return fail(res, 500, 'internal', '增强设计功能出错了，已停止；你原来的课程与学习记录不受影响。')
    }
  })
}
export function registerAdvancedHttp(ctx: { logger?: { warn(message: string): void } } | undefined, server: WebServerLike, deps: AdvancedHttpDeps): () => void {
  const log = (message: string): void => { ctx?.logger?.warn(message) }
  return server.register({ kind: 'prefix', path: ADVANCED_PREFIX, auth: 'required', handler: createAdvancedHandler({ ...deps, log }) })
}
