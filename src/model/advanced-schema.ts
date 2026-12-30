/**
 * 深度学习设计增强：Zod 结构、业务校验、错误类型。
 * 这个文件只依赖 zod 与纯类型，不碰旧课程/进度/小测/回顾的数据结构，也不依赖宿主服务。
 */
import { z } from 'zod'

import { COURSE_KINDS } from './course/types.js'

export const ADVANCED_SCHEMA_VERSION = 1
/** 模型给出的节点 id 必须短、稳定、只用 ASCII，方便引用和编辑。 */
export const ADVANCED_ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/

export const WeightSchema = z.enum(['A', 'B', 'C', 'D'])
export type Weight = z.infer<typeof WeightSchema>
export const WEIGHTS = ['A', 'B', 'C', 'D'] as const

export const ConfidenceSchema = z.enum(['high', 'medium', 'low'])
export type Confidence = z.infer<typeof ConfidenceSchema>

export const OriginSchema = z.enum(['material', 'syllabus', 'exam', 'web', 'ai-inferred', 'user'])
export type Origin = z.infer<typeof OriginSchema>

export const CoverageSchema = z.enum(['covered', 'partial', 'missing', 'conflict', 'unknown'])
export const DepthSchema = z.enum(['remember', 'understand', 'apply', 'analyze'])

export const DIMENSIONS = ['foundation', 'goalRelevance', 'examData', 'prerequisite', 'difficultyMisconception', 'materialCoverage'] as const
export type Dimension = (typeof DIMENSIONS)[number]
export const DIMENSION_LABEL: Readonly<Record<Dimension, string>> = {
  foundation: '学科基础性',
  goalRelevance: '目标相关性',
  examData: '考纲/考试数据',
  prerequisite: '先修依赖',
  difficultyMisconception: '难度与常见误区',
  materialCoverage: '资料覆盖度',
}

export const BasisFactorSchema = z.object({
  dimension: z.enum(DIMENSIONS),
  judgment: z.enum(['high', 'medium', 'low', 'unknown']),
  reason: z.string().trim().min(1).max(1200),
  origin: OriginSchema,
  confidence: ConfidenceSchema,
})
export type BasisFactor = z.infer<typeof BasisFactorSchema>

export const WeightBasisSchema = z.object({
  factors: z.array(BasisFactorSchema).min(1).max(24),
})

export const SourceSchema = z.object({
  kind: OriginSchema,
  ref: z.string().trim().min(1).max(500),
  url: z.string().trim().max(1000).optional(),
  title: z.string().trim().max(300).optional(),
  accessedAt: z.string().trim().max(80).optional(),
  confidence: ConfidenceSchema.optional(),
})
export type Source = z.infer<typeof SourceSchema>

export const BlueprintNodeSchema = z.object({
  id: z.string().regex(ADVANCED_ID),
  parentId: z.string().regex(ADVANCED_ID).nullable().optional(),
  title: z.string().trim().min(1).max(160),
  kind: z.enum(['module', 'lesson', 'point']),
  weight: WeightSchema,
  weightBasis: WeightBasisSchema,
  timeShare: z.number().int().min(0).max(100),
  prereqIds: z.array(z.string().regex(ADVANCED_ID)).max(40),
  depth: DepthSchema.optional(),
  sources: z.array(SourceSchema).min(1).max(16),
  confidence: ConfidenceSchema,
  coverage: CoverageSchema.optional(),
  origin: OriginSchema,
  userEdited: z.boolean().optional(),
  gap: z.string().trim().max(2000).optional(),
  note: z.string().trim().max(2000).optional(),
})
export type BlueprintNode = z.infer<typeof BlueprintNodeSchema>

export const BlueprintGapSchema = z.object({
  id: z.string().regex(ADVANCED_ID),
  description: z.string().trim().min(1).max(800),
  impact: z.string().trim().min(1).max(800),
  options: z.array(z.enum(['add-material', 'approve-web-research', 'continue-with-current'])).min(1).max(3),
})
export type BlueprintGap = z.infer<typeof BlueprintGapSchema>

const ModelBlueprintSchema = z.object({
  version: z.literal(1).default(1),
  topic: z.string().trim().min(1).max(300),
  status: z.enum(['draft', 'confirmed', 'stale']).default('draft'),
  goal: z.string().trim().max(4000).optional(),
  basisConfidence: ConfidenceSchema.optional(),
  nodes: z.array(BlueprintNodeSchema).min(1).max(80),
  gaps: z.array(BlueprintGapSchema).max(20),
})
export type Blueprint = Omit<z.infer<typeof ModelBlueprintSchema>, 'status'> & { status: 'draft' | 'confirmed' | 'stale' }

export class BlueprintInvalidError extends Error {
  constructor(readonly issues: readonly string[]) {
    super(issues.join('；'))
    this.name = 'BlueprintInvalidError'
  }
}

const zodIssues = (error: z.ZodError): string[] =>
  error.issues.map((issue) => `${issue.path.length > 0 ? issue.path.join('.') : 'root'}: ${issue.message}`)

/** 纯路由错误，宿主端转成对应的 HTTP 状态码与中文提示。 */
export class AdvancedError extends Error {
  constructor(readonly code: string, message: string, readonly status = 400, readonly details?: unknown) {
    super(message)
    this.name = 'AdvancedError'
  }
}

export interface BlueprintCheckOptions {
  /** 只有经过用户确认的联网补查结果里的 URL 才能作为 web 来源。 */
  readonly allowedWebUrls?: readonly string[] | undefined
  /** 传了它，material/syllabus/exam 来源的 ref 必须等于某份已上传资料的 name，不能编造书名/章节。 */
  readonly allowedMaterialNames?: readonly string[] | undefined
}

const isHttpUrl = (value: string): boolean => {
  try {
    const url = new URL(value)
    return url.protocol === 'http:' || url.protocol === 'https:'
  } catch {
    return false
  }
}

const AGG_RANK: Record<Weight, number> = { A: 4, B: 3, C: 2, D: 1 }

/** 父节点权重/时间占比只能由下面所有知识点汇总；模型或用户给父节点填的值不算数。 */
function aggregatesOf(blueprint: Blueprint): Map<string, { timeShare: number; weight: Weight }> {
  const byId = new Map(blueprint.nodes.map((node) => [node.id, node]))
  const children = new Map<string, BlueprintNode[]>()
  for (const node of blueprint.nodes) {
    if (!node.parentId || !byId.has(node.parentId) || node.parentId === node.id) continue
    const list = children.get(node.parentId) ?? []
    list.push(node)
    children.set(node.parentId, list)
  }
  const pointsUnder = (id: string, seen: Set<string>): BlueprintNode[] => {
    const node = byId.get(id)
    if (!node || seen.has(id)) return []
    seen.add(id)
    if (node.kind === 'point') return [node]
    return (children.get(id) ?? []).flatMap((child) => pointsUnder(child.id, seen))
  }
  const out = new Map<string, { timeShare: number; weight: Weight }>()
  for (const node of blueprint.nodes) {
    if (node.kind === 'point') continue
    const points = pointsUnder(node.id, new Set<string>())
    const timeShare = points.reduce((sum, point) => sum + point.timeShare, 0)
    const best = points.reduce((top, point) => Math.max(top, AGG_RANK[point.weight]), 0)
    const score = points.reduce((sum, point) => sum + AGG_RANK[point.weight] * point.timeShare, 0)
    const avg = timeShare > 0 ? score / timeShare : best
    const weight: Weight = avg >= 3.5 ? 'A' : avg >= 2.5 ? 'B' : avg >= 1.5 ? 'C' : 'D'
    out.set(node.id, { timeShare, weight })
  }
  return out
}

/** 规范化：父节点（模块/课）的 weight/timeShare 由子知识点汇总，先修关系只保留在知识点上。 */
export function normalizeBlueprint(blueprint: Blueprint): Blueprint {
  const agg = aggregatesOf(blueprint)
  return {
    ...blueprint,
    nodes: blueprint.nodes.map((node) => node.kind === 'point' ? node : { ...node, ...(agg.get(node.id) ?? { timeShare: 0, weight: 'D' as const }), prereqIds: [] }),
  }
}

export function blueprintIssues(blueprint: Blueprint, options: BlueprintCheckOptions = {}): string[] {
  const issues: string[] = []
  const allowed = new Set(options.allowedWebUrls ?? [])
  const materialNames = options.allowedMaterialNames === undefined ? undefined : new Set(options.allowedMaterialNames)
  if (blueprint.topic.trim() === '') issues.push('主题不能为空')
  const byId = new Map<string, BlueprintNode>()
  for (const node of blueprint.nodes) {
    if (byId.has(node.id)) issues.push(`节点 id 重复：${node.id}`)
    byId.set(node.id, node)
  }
  const children = new Map<string, number>()
  for (const node of blueprint.nodes) {
    if (node.parentId && byId.has(node.parentId) && node.parentId !== node.id) children.set(node.parentId, (children.get(node.parentId) ?? 0) + 1)
  }
  const points = blueprint.nodes.filter((node) => node.kind === 'point')
  if (points.length === 0) issues.push('蓝图至少要有一个知识点（kind=point）：不能只停在模块或课')
  let totalShare = 0
  for (const node of blueprint.nodes) {
    if (node.kind === 'point') totalShare += node.timeShare
    const title = `节点「${node.title}」`
    const dimensions = new Set(node.weightBasis.factors.map(({ dimension }) => dimension))
    if (node.kind === 'point') {
      for (const dimension of DIMENSIONS) {
        if (!dimensions.has(dimension)) issues.push(`${title} 缺少「${DIMENSION_LABEL[dimension]}」维度依据`)
      }
    }
    for (const factor of node.weightBasis.factors) {
      if (factor.origin === 'ai-inferred' && factor.confidence === 'high') issues.push(`${title} 的 AI 推断依据不能标为高置信度`)
    }
    if (node.origin === 'ai-inferred' && node.confidence === 'high') issues.push(`${title} 是 AI 推测，置信度不能标为 high`)
    if (node.sources.length === 0) issues.push(`${title} 没有来源`)
    for (const source of node.sources) {
      if (materialNames !== undefined && (source.kind === 'material' || source.kind === 'syllabus' || source.kind === 'exam') && !materialNames.has(source.ref)) {
        issues.push(`${title} 的资料来源「${source.ref}」不是已上传资料名，不能编造出处`)
      }
      if (source.kind === 'web') {
        if (source.url === undefined || !isHttpUrl(source.url)) issues.push(`${title} 的 web 来源缺少有效 URL`)
        else if (!allowed.has(source.url)) issues.push(`${title} 引用了未获批准的联网来源：${source.url}`)
        if (source.confidence === 'high' && !allowed.has(source.url ?? '')) issues.push(`${title} 的未核实 web 来源不能标为高置信度`)
      }
      if (source.kind === 'ai-inferred' && source.confidence === 'high') issues.push(`${title} 的 AI 推测来源不能标为高置信度`)
    }
    if (node.parentId === node.id) issues.push(`${title} 不能以自己为父节点`)
    if (node.parentId !== null && node.parentId !== undefined) {
      const parent = byId.get(node.parentId)
      if (!parent) issues.push(`${title} 的父节点不存在：${node.parentId}`)
      else {
        if (parent.kind === 'point') issues.push(`${title} 不能挂在知识点下`)
        if (parent.kind === 'lesson' && node.kind !== 'point') issues.push(`${title} 应挂在模块或课程节点下`)
        if (node.kind === 'module') issues.push(`${title} 是模块，不能再有父节点`)
      }
    }
    const childCount = children.get(node.id) ?? 0
    if (node.kind === 'point' && childCount > 0) issues.push(`${title} 是知识点，不能再有子节点`)
    if (node.kind !== 'point' && childCount === 0) issues.push(`${title} 是${node.kind === 'module' ? '模块' : '课'}，必须继续拆到知识点`)
    if (node.kind !== 'point' && node.prereqIds.length > 0) issues.push(`${title} 不能单独写先修关系，请把先修关系放在知识点上`)
    if ((node.parentId === null || node.parentId === undefined) && node.kind !== 'module') issues.push(`${title} 是根节点，必须是模块`)
    if (node.kind === 'point') {
      for (const prereq of node.prereqIds) {
        if (prereq === node.id) issues.push(`${title} 不能把自己列为先修`)
        else if (!byId.has(prereq)) issues.push(`${title} 的先修节点不存在：${prereq}`)
        else if (byId.get(prereq)?.kind !== 'point') issues.push(`${title} 的先修「${prereq}」必须是知识点`)
      }
    }
  }
  if (points.length > 0 && totalShare !== 100) issues.push(`全部知识点的建议时间占比合计为 ${totalShare}%，必须等于 100%`)
  // 父节点链不能成环
  for (const node of blueprint.nodes) {
    const seen = new Set<string>([node.id])
    let cursor: BlueprintNode | undefined = node
    let guard = 0
    while (cursor?.parentId && guard++ <= blueprint.nodes.length) {
      if (seen.has(cursor.parentId)) {
        issues.push(`节点「${node.title}」的层级关系存在环`)
        break
      }
      seen.add(cursor.parentId)
      cursor = byId.get(cursor.parentId)
    }
  }
  // 先修关系必须是有向无环图
  const indegree = new Map<string, number>()
  const dependents = new Map<string, string[]>()
  for (const node of points) {
    const validPrereqs = node.prereqIds.filter((id) => id !== node.id && byId.get(id)?.kind === 'point')
    indegree.set(node.id, validPrereqs.length)
    for (const prereq of validPrereqs) {
      const list = dependents.get(prereq) ?? []
      list.push(node.id)
      dependents.set(prereq, list)
    }
  }
  const queue = [...indegree.entries()].filter(([, count]) => count === 0).map(([id]) => id)
  let visited = 0
  while (queue.length > 0) {
    const id = queue.shift()
    if (id === undefined) break
    visited += 1
    for (const dependent of dependents.get(id) ?? []) {
      const next = (indegree.get(dependent) ?? 0) - 1
      indegree.set(dependent, next)
      if (next === 0) queue.push(dependent)
    }
  }
  if (visited !== points.length && points.length > 0) issues.push('先修关系存在环，请去掉形成环的先修边')
  return issues
}

/** 解析并校验模型给出的蓝图；任何一项不合法都抛 BlueprintInvalidError，不展示半成品。 */
export function parseBlueprint(raw: unknown, options: BlueprintCheckOptions = {}): Blueprint {
  const parsed = ModelBlueprintSchema.safeParse(raw)
  if (!parsed.success) throw new BlueprintInvalidError(zodIssues(parsed.error))
  const blueprint: Blueprint = normalizeBlueprint({ ...parsed.data, version: 1, status: 'draft' })
  const issues = blueprintIssues(blueprint, options)
  if (issues.length > 0) throw new BlueprintInvalidError(issues)
  return blueprint
}

/* ------------------------------------------------------------- 资料体检 */

export const MaterialRoleSchema = z.enum(['textbook', 'syllabus', 'past-exam', 'notes', 'exercises', 'paper', 'other'])
export type MaterialRole = z.infer<typeof MaterialRoleSchema>
export const MATERIAL_ROLE_LABEL: Readonly<Record<MaterialRole, string>> = {
  textbook: '主教材',
  syllabus: '考纲/培养方案',
  'past-exam': '往年真题/试卷',
  notes: '讲义/笔记',
  exercises: '习题',
  paper: '论文',
  other: '其他资料',
}

export const AuditMaterialSchema = z.object({
  name: z.string().trim().min(1).max(300),
  role: MaterialRoleSchema,
  readable: z.boolean(),
  coverage: z.string().trim().min(1).max(2000),
  duplicates: z.string().trim().max(1000).optional(),
  conflicts: z.string().trim().max(1000).optional(),
  unreadablePages: z.array(z.string().trim().min(1).max(200)).max(50).optional(),
  note: z.string().trim().max(1000).optional(),
})
export type AuditMaterial = z.infer<typeof AuditMaterialSchema>

export const AuditGapSchema = z.object({
  description: z.string().trim().min(1).max(800),
  impact: z.string().trim().min(1).max(800),
  options: z.array(z.enum(['add-material', 'approve-web-research', 'continue-with-current'])).min(1).max(3),
})
export type AuditGap = z.infer<typeof AuditGapSchema>

export const AuditResultSchema = z.object({
  summary: z.string().trim().min(1).max(4000),
  materials: z.array(AuditMaterialSchema).min(1).max(24),
  gaps: z.array(AuditGapSchema).max(8),
  missingEssentials: z.array(z.string().trim().min(1).max(200)).max(12).optional(),
})
export type AuditResult = z.infer<typeof AuditResultSchema>

export function parseAudit(raw: unknown, materialNames: readonly string[]): AuditResult {
  const parsed = AuditResultSchema.safeParse(raw)
  if (!parsed.success) throw new BlueprintInvalidError(zodIssues(parsed.error))
  const issues: string[] = []
  const expected = new Set(materialNames)
  const seen = new Set<string>()
  for (const entry of parsed.data.materials) {
    if (!expected.has(entry.name)) issues.push(`体检结果里出现了未上传的资料：${entry.name}`)
    if (seen.has(entry.name)) issues.push(`资料「${entry.name}」在体检结果里重复`)
    seen.add(entry.name)
  }
  for (const name of materialNames) {
    if (!seen.has(name)) issues.push(`体检结果没有覆盖资料：${name}`)
  }
  if (issues.length > 0) throw new BlueprintInvalidError(issues)
  return parsed.data
}

export const IntakeSchema = z.object({
  foundation: z.string().trim().min(1).max(2000),
  goal: z.string().trim().min(1).max(2000),
  examRequirement: z.string().trim().max(2000).optional(),
  timeAvailable: z.string().trim().min(1).max(500),
})
export type AdvancedIntake = z.infer<typeof IntakeSchema>

export const DesignKindSchema = z.enum(COURSE_KINDS)
export type DesignKind = z.infer<typeof DesignKindSchema>
