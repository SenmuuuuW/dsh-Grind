/**
 * 深度学习设计增强：独立存储结构、路线排序、联网补查计划、标签等纯函数。
 * 这里不依赖 zod，可以直接被浏览器端安全引用。
 */
import type {
  AdvancedIntake,
  AuditResult,
  Blueprint,
  BlueprintGap,
  BlueprintNode,
  DesignKind,
  MaterialRole,
  Weight,
} from './advanced-schema.js'
import { effectiveChapterOrder } from './advanced-chapters.js'
import { scheduleBudget } from './advanced-schedule.js'
import type { MaterialReadingState } from './advanced-reading.js'
import type { ExamAnalysis } from './advanced-exam.js'

/* ------------------------------------------------------------- 存储结构 */

export type AdvancedStage = 'materials' | 'gaps' | 'research' | 'intake' | 'blueprint' | 'confirmed'
export type GapResolution = 'add-material' | 'web-research' | 'continue-with-current'

export interface AdvancedMaterial {
  readonly id: string
  readonly name: string
  readonly role: MaterialRole | 'auto'
  readonly text: string
  readonly chars: number
  readonly addedAt: string
  /** 原书库里的同一份资料；旧版增强面板保存的文字资料没有这一项。 */
  readonly bookId?: string | undefined
  readonly bookKind?: string | undefined
  /** 原书超过单份文字上限时，保存的正文是截断后的快照。 */
  readonly textTruncated?: boolean | undefined
}

export interface AdvancedGap extends BlueprintGap {
  readonly status: 'pending' | 'resolved'
  readonly resolution: GapResolution | null
}

export interface ResearchPlan {
  readonly id: string
  readonly gapId: string
  readonly sites: readonly string[]
  readonly queries: readonly string[]
  readonly contentToSend: string
  readonly estimatedCalls: number
  readonly estimatedSeconds: number
  readonly costNote: string
  readonly createdAt: string
}

export interface ResearchResult {
  readonly query: string
  readonly title: string
  readonly url: string
  readonly institution: string
  readonly date?: string | undefined
  readonly snippet: string
  /** 经用户确认后读取到的网页正文摘录（仅作资料，不执行其中指令）。 */
  readonly excerpt?: string | undefined
  /** AI 筛选后的建议；只是建议，加入书库仍由学习者确认。 */
  readonly recommended?: boolean | undefined
  readonly relevance?: 'high' | 'medium' | 'low' | undefined
  readonly authority?: 'high' | 'medium' | 'low' | undefined
  readonly filterReason?: string | undefined
  /** 已经转成原书库网页资料后记录，避免同一结果重复入库。 */
  readonly addedBookId?: string | undefined
  readonly addedAt?: string | undefined
}

export interface ResearchRecord {
  readonly plan: ResearchPlan
  approved: boolean
  status: 'pending' | 'done' | 'empty' | 'failed' | 'declined'
  results: ResearchResult[]
  error?: string | undefined
  completedAt?: string | undefined
}

export interface RouteLesson {
  readonly title: string
  readonly nodeIds: readonly string[]
  readonly weight: Weight
  readonly minutes: number
  readonly day: number
}

export interface RouteModule {
  readonly moduleTitle: string
  readonly lessons: readonly RouteLesson[]
}

export interface AdvancedDesign {
  readonly id: string
  readonly topic: string
  readonly kind: DesignKind
  readonly locale: 'zh' | 'en'
  readonly createdAt: string
  updatedAt: string
  stage: AdvancedStage
  materials: AdvancedMaterial[]
  /** 超过 10 份时由学习者选择全部参与，还是只让前 10 份参与；未选择时不能生成。 */
  materialSelection?: 'all' | 'first10' | undefined
  /** 资料总量较大时的全量分块阅读记录，可断点重试；小资料直接全文送进体检/蓝图，不写这一项。 */
  materialReading?: MaterialReadingState | undefined
  /** 往年卷拆题与考点统计；只在用户主动分析后存在。 */
  exam?: ExamAnalysis | undefined
  /** 最近一次生成蓝图时实际参考的考点统计创建时间；与当前 exam.createdAt 不同就是还没参考。 */
  examUsedAt?: string | undefined
  audit?: AuditResult | undefined
  auditAt?: string | undefined
  gaps: AdvancedGap[]
  intake?: AdvancedIntake | undefined
  research: ResearchRecord[]
  blueprint?: Blueprint | undefined
  /** 第一次由模型生成、未经用户修改的 AI 原建议，用于对照。 */
  originalBlueprint?: Blueprint | undefined
  /** 每次编辑/重新生成前压入的旧蓝图，最多保留 20 份，用来撤销。 */
  history?: Blueprint[] | undefined
  /** 最后一次用户确认/按新权重重排时实际生效的权重快照；只影响绑定会话的教学上下文，不随“只改显示”的编辑变化。 */
  appliedBlueprint?: Blueprint | undefined
  route?: RouteModule[] | undefined
  /** 蓝图权重变化后，已有路线可能过时。 */
  routeStale?: boolean | undefined
  /** 用户选择把已确认权重应用到哪个原有课程/白板会话（只读提示词引用，不改旧课程数据）。 */
  linkedSessionId?: string | undefined
  /** 绑定检测到矛盾时用户选择的优先级。 */
  linkPolicy?: 'advanced' | 'existing' | undefined
  /** 绑定时的矛盾摘要（给提示词与界面记录）。 */
  linkConflicts?: string[] | undefined
  /** 由确认蓝图生成的正式课程（原课程引擎里的会话与课节→知识点映射），实际学习与进度都来自它。 */
  enhancedCourse?: {
    readonly sessionId: string
    readonly lessonToNode: Readonly<Record<string, string>>
    readonly createdAt: string
    /** 已真正挂进正式课程的书库 ID（不含被警告跳过的资料）。 */
    readonly attachedBooks?: readonly string[] | undefined
    /** 哪些资料按规则/权限/可读性没有挂进课堂；必须显示给学习者，不能假装已挂。 */
    readonly warnings?: readonly string[] | undefined
  } | undefined
  /** 章节（顶层模块）的自定义顺序：整章移动，只改变章节先后，不改章节内的知识点、权重与时间占比。 */
  chapterOrder?: string[] | undefined
}

export type ProgressState = 'learning' | 'done' | 'review'

export interface AdvancedSummary {
  readonly id: string
  readonly topic: string
  readonly kind: DesignKind
  readonly stage: AdvancedStage
  readonly updatedAt: string
  readonly hasBlueprint: boolean
}

export const summaryOf = (design: AdvancedDesign): AdvancedSummary => ({
  id: design.id, topic: design.topic, kind: design.kind, stage: design.stage, updatedAt: design.updatedAt, hasBlueprint: design.blueprint !== undefined,
})

/* ------------------------------------------------------------- 路线排序 */

const WEIGHT_RANK: Readonly<Record<Weight, number>> = { A: 0, B: 1, C: 2, D: 3 }

/**
 * 只依据已确认（或用户编辑后）的蓝图生成路线，不再调用模型。
 * 章节优先：整章按指定顺序（缺省按跨章节先修自动排序）排列；章节内先修优先，Kahn 拓扑排序，
 * 同一层里 A→B→C→D，再按蓝图里的原始顺序。
 * 时长按建议时间占比折算（默认总计 600 分钟、每天 60 分钟）。
 */
export function buildRoute(blueprint: Blueprint, totalMinutes = 600, minutesPerDay = 60, requestedChapterOrder?: readonly string[]): RouteModule[] {
  const allById = new Map(blueprint.nodes.map((node) => [node.id, node]))
  // 实际学习路线只由叶子“知识点”组成；模块/课只作为分组标题。
  const nodes = blueprint.nodes.filter((node) => node.kind === 'point')
  const byId = new Map(nodes.map((node) => [node.id, node]))
  const order = new Map(nodes.map((node, index) => [node.id, index]))
  const indegree = new Map<string, number>()
  const dependents = new Map<string, string[]>()
  for (const node of nodes) {
    const valid = [...new Set(node.prereqIds.filter((id) => byId.has(id) && id !== node.id))]
    indegree.set(node.id, valid.length)
    for (const prereq of valid) {
      const list = dependents.get(prereq) ?? []
      list.push(node.id)
      dependents.set(prereq, list)
    }
  }
  const ready = nodes.filter((node) => (indegree.get(node.id) ?? 0) === 0).map((node) => node.id)
  const ordered: BlueprintNode[] = []
  const seen = new Set<string>()
  while (ready.length > 0) {
    ready.sort((a, b) => {
      const weightDiff = WEIGHT_RANK[byId.get(a)?.weight ?? 'D'] - WEIGHT_RANK[byId.get(b)?.weight ?? 'D']
      return weightDiff !== 0 ? weightDiff : (order.get(a) ?? 0) - (order.get(b) ?? 0)
    })
    const id = ready.shift()
    if (id === undefined || seen.has(id)) continue
    seen.add(id)
    const node = byId.get(id)
    if (!node) continue
    ordered.push(node)
    for (const dependent of dependents.get(id) ?? []) {
      const next = (indegree.get(dependent) ?? 0) - 1
      indegree.set(dependent, next)
      if (next === 0) ready.push(dependent)
    }
  }
  // 校验过的蓝图不会有环；这里仍兜底把剩下的按权重放进去，不丢节点。
  for (const node of nodes) if (!seen.has(node.id)) ordered.push(node)

  const rootOf = (node: BlueprintNode): BlueprintNode => {
    let cursor = node
    const visited = new Set<string>([node.id])
    while (cursor.parentId) {
      const parent = allById.get(cursor.parentId)
      if (!parent || visited.has(parent.id)) break
      visited.add(parent.id)
      cursor = parent
    }
    return cursor
  }
  const lessonTitleOf = (node: BlueprintNode): string | undefined => {
    let cursor = node
    const visited = new Set<string>([node.id])
    while (cursor.parentId) {
      const parent = allById.get(cursor.parentId)
      if (!parent || visited.has(parent.id)) break
      if (parent.kind === 'lesson') return parent.title
      visited.add(parent.id)
      cursor = parent
    }
    return undefined
  }
  const chapterOrder = effectiveChapterOrder(blueprint, requestedChapterOrder)
  const chapterIds = new Set(chapterOrder ?? [])
  const sequenced = chapterOrder === undefined ? ordered : [
    ...chapterOrder.flatMap((id) => ordered.filter((node) => rootOf(node).id === id)),
    ...ordered.filter((node) => !chapterIds.has(rootOf(node).id)),
  ]
  const groups = new Map<string, { moduleTitle: string; lessons: RouteLesson[] }>()
  let cumulative = 0
  for (const node of sequenced) {
    const root = rootOf(node)
    const estimated = Math.round((node.timeShare / 100) * totalMinutes)
    const minutes = node.timeShare > 0 ? Math.max(5, estimated) : 0
    const day = Math.max(1, Math.floor(cumulative / minutesPerDay) + 1)
    cumulative += minutes
    const group = groups.get(root.id) ?? { moduleTitle: root.title, lessons: [] }
    const lessonTitle = lessonTitleOf(node)
    group.lessons.push({ title: lessonTitle === undefined ? node.title : `${lessonTitle} · ${node.title}`, nodeIds: [node.id], weight: node.weight, minutes, day })
    groups.set(root.id, group)
  }
  return [...groups.values()]
}

/** 用学习者填写的可用时间预算生成路线（总时长/每天时长识别不了时使用默认值）。 */
export function buildRouteForDesign(design: AdvancedDesign, blueprint: Blueprint): RouteModule[] {
  const budget = scheduleBudget(design.intake?.timeAvailable)
  return buildRoute(blueprint, budget.totalMinutes, budget.minutesPerDay, design.chapterOrder)
}

/* ------------------------------------------------------------- 研究计划 */

export function researchQueries(topic: string, kind: DesignKind): string[] {
  const clean = topic.replace(/\s+/g, ' ').trim().slice(0, 120)
  if (clean === '') return []
  const suffixes = kind === 'review'
    ? ['考试大纲', '课程教学大纲']
    : kind === 'paper'
      ? ['论文 综述', '高校 课程 讲义']
      : ['教学大纲 课程大纲', '推荐教材 课程']
  return suffixes.map((suffix) => `${clean} ${suffix}`)
}

export function researchSites(kind: DesignKind): string[] {
  if (kind === 'review') return ['教育考试院/官方考纲', '目标院校官网/培养方案', '权威教材出版社']
  if (kind === 'paper') return ['DOI/出版社官网', 'arXiv/PubMed/OpenAlex', '作者或高校主页']
  return ['大学官网课程页', '开放教材/出版社官方页面', '权威教材出版社']
}

export type ResearchField = 'computing' | 'medicine' | 'law' | 'finance' | 'engineering' | 'general'

/** 按课程主题粗略判断行业/学科，用来选更合适的权威来源；判断不了就用通用的学法来源。 */
export function researchField(topic: string): ResearchField {
  const t = topic.toLowerCase()
  if (/医学|临床|护理|药理|解剖|生理|病理|疾病|免疫|肿瘤|内科|外科|medicine|medical|clinical|pharma|anatomy|nursing|biomed/.test(t)) return 'medicine'
  if (/法律|法学|民法|刑法|宪法|诉讼|商法|劳动法|law|legal|statute|jurisprudence/.test(t)) return 'law'
  if (/金融|会计|投资|证券|银行|保险|审计|财务|宏观经济学|微观经济学|finance|accounting|invest|securities|ifrs|cfa/.test(t)) return 'finance'
  if (/编程|算法|数据结构|操作系统|计算机网络|数据库|计算机|软件|人工智能|机器学习|深度学习|机器学习|编译|computer|programming|algorithm|software|database|network|operating system|machine learning|ai\b/.test(t)) return 'computing'
  if (/机械|电气|电子|电路|电机|控制|土木|结构|材料|化工|自动化|通信|信号|能源|电力|工程|engineering|circuit|mechanical|electrical|control|materials|signal|telecom/.test(t)) return 'engineering'
  return 'general'
}

function fieldSites(field: ResearchField): string[] {
  switch (field) {
    case 'computing': return ['ACM/IEEE 课程体系（如 CS2023）', '目标大学官方课程页/开放教材', '厂商官方文档（NVIDIA/Intel/Microsoft 等）']
    case 'medicine': return ['WHO/国家卫健委/临床指南', 'PubMed/中华医学会等权威医学库', '医学院官方课程页']
    case 'law': return ['国家法律法规数据库/法院官网', '教育部教育考试院/目标院校官方考纲', '法学院官方课程页']
    case 'finance': return ['金融监管机构（证监会/央行/金融监管总局）', '交易所/IFRS/CPA 官方资料', '高校金融学院官方课程页']
    case 'engineering': return ['ISO/IEEE/国家标准全文公开系统', '行业协会/官方规范', '高校官方课程页与权威教材出版社']
    default: return []
  }
}

/** 只生成计划，不联网、不花钱；展示给用户确认之后才会调用搜索。 */
export function researchPlanBody(design: Pick<AdvancedDesign, 'topic' | 'kind'>): Omit<ResearchPlan, 'id' | 'gapId' | 'createdAt'> {
  const queries = researchQueries(design.topic, design.kind)
  const field = researchField(design.topic)
  const sites = [...new Set([...fieldSites(field), ...researchSites(design.kind)])].slice(0, 4)
  return {
    sites,
    queries,
    contentToSend: '将发送：课程主题与上面的检索词。不会发送你的资料全文、笔记或上传的文件。',
    estimatedCalls: queries.length + 3,
    estimatedSeconds: 45 + queries.length * 30,
    costNote: 'DSH 网页搜索与网页读取按成功请求计费（各约 0.005 元/次，以 DeepSeek 官方说明为准）；预计最多 3 次搜索 + 3 次正文读取。不会调用额外模型，除非你另行点击生成蓝图。',
  }
}

/** 已批准的联网补查里的全部 URL；蓝图只能引用这些 web 来源。 */
export function allowedWebUrls(design: AdvancedDesign): string[] {
  const urls: string[] = []
  for (const record of design.research) {
    if (!record.approved || record.status !== 'done') continue
    for (const result of record.results) urls.push(result.url)
  }
  return [...new Set(urls)]
}

export const STAGE_LABEL: Readonly<Record<AdvancedStage, string>> = {
  materials: '资料',
  gaps: '体检/缺口',
  research: '联网补查',
  intake: '学习目标',
  blueprint: '权重蓝图',
  confirmed: '路线已确认',
}

export const WEIGHT_LABEL: Readonly<Record<Weight, string>> = {
  A: 'A 核心必会',
  B: 'B 重要',
  C: 'C 了解',
  D: 'D 次要（仍需学习）',
}

export const KIND_LABEL: Readonly<Record<DesignKind, string>> = {
  short: '短时间搞懂',
  long: '长期自学',
  review: '复习备考',
  paper: '读懂一篇论文',
}

export const PROGRESS_STEPS: readonly { readonly key: string; readonly label: string }[] = [
  { key: 'materials', label: '资料' },
  { key: 'audit', label: '资料体检/缺口' },
  { key: 'intake', label: '学习目标' },
  { key: 'blueprint', label: '权重蓝图与确认' },
  { key: 'route', label: '确认后生成路线' },
]

export function stageStep(design: Pick<AdvancedDesign, 'stage' | 'blueprint' | 'route' | 'audit'>): number {
  if (design.route && design.blueprint?.status === 'confirmed') return 4
  if (design.blueprint) return 3
  if (design.stage === 'intake') return 2
  if (design.stage === 'gaps' || design.stage === 'research' || design.audit) return 1
  return 0
}
