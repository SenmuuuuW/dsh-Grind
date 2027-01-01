/** 增强面板的客户端文案与常量（不带 zod，不进模型校验代码）。 */
import { ADVANCED_MATERIAL_MAX_CHARS, ADVANCED_MAX_MATERIALS, ADVANCED_MATERIAL_CHOICE_THRESHOLD } from '../../model/advanced-reading.js'
import type { AdvancedDesign, Blueprint, BlueprintNode, DesignKind, Dimension, GapResolution, MaterialRole, ProgressState, Weight } from '../../model/advanced.js'

export { ADVANCED_MATERIAL_MAX_CHARS }
export const WEIGHTS: readonly Weight[] = ['A', 'B', 'C', 'D']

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
export const DIMENSION_LABEL: Readonly<Record<Dimension, string>> = {
  foundation: '学科基础性',
  goalRelevance: '目标相关性',
  examData: '考纲/考试数据',
  prerequisite: '先修依赖',
  difficultyMisconception: '难度与常见误区',
  materialCoverage: '资料覆盖度',
}
export const MATERIAL_ROLE_LABEL: Readonly<Record<MaterialRole, string>> = {
  textbook: '主教材',
  syllabus: '考纲/培养方案',
  'past-exam': '往年真题/试卷',
  notes: '讲义/笔记',
  exercises: '习题',
  paper: '论文',
  other: '其他资料',
}
export const STAGE_LABEL: Readonly<Record<AdvancedDesign['stage'], string>> = {
  materials: '资料',
  gaps: '体检/缺口',
  research: '联网补查',
  intake: '学习目标',
  blueprint: '权重蓝图',
  confirmed: '路线已确认',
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

export const GUIDE: Readonly<Record<DesignKind, string>> = {
  short: '短时间搞懂：优先放主教材的相关章节/讲义，加上考纲或老师给的考试范围（有就放）。真题可选，帮你判断哪些必须会。',
  long: '长期自学：建议主教材 1 本（至少放目录和核心章节的文本）+ 课程大纲/培养方案（有就放）；笔记、习题、真题可选。',
  review: '复习备考：近年真题/试卷最重要（有就放）+ 主教材相关章节 + 考纲/考试范围。有真题时，权重会参考实际考过的考点。',
  paper: '读懂一篇论文：请放论文正文文本（摘要、方法、结果、讨论越完整越好）+ 相关背景教材/讲义章节；也可以粘贴关键段落。',
}
export const ORIGIN_LABEL: Readonly<Record<string, string>> = {
  material: '来自上传资料', syllabus: '考纲/培养方案', exam: '考试/真题资料', web: '已确认的联网补查', 'ai-inferred': 'AI 推测（无外部依据）', user: '用户手动修改',
}
export const COVERAGE_LABEL: Readonly<Record<string, string>> = {
  covered: '资料已覆盖', partial: '部分覆盖', missing: '缺失', conflict: '资料冲突', unknown: '未知/未查',
}
export const DEPTH_LABEL: Readonly<Record<string, string>> = {
  remember: '记住', understand: '理解', apply: '应用', analyze: '分析',
}
export const JUDGMENT_LABEL: Readonly<Record<string, string>> = { high: '高', medium: '中', low: '低', unknown: '未知' }
export const CONFIDENCE_LABEL: Readonly<Record<string, string>> = { high: 'high（高）', medium: 'medium（中）', low: 'low（低）' }
export const RESOLUTION_LABEL: Readonly<Record<GapResolution, string>> = {
  'add-material': '补充资料', 'web-research': '已授权并联网补查', 'continue-with-current': '按现有资料继续（推测会标低/中置信度）',
}

export const MAX_MATERIALS = ADVANCED_MAX_MATERIALS
export const MATERIAL_CHOICE_THRESHOLD = ADVANCED_MATERIAL_CHOICE_THRESHOLD
const TEXT_EXTENSIONS = new Set(['txt', 'md', 'markdown', 'csv', 'tsv', 'json', 'tex', 'rst', 'html', 'htm', 'xml', 'yaml', 'yml', 'log'])
export function isTextFile(file: File): boolean {
  if (file.type.startsWith('text/')) return true
  const name = file.name.toLowerCase()
  const dot = name.lastIndexOf('.')
  return dot >= 0 && TEXT_EXTENSIONS.has(name.slice(dot + 1))
}
export function isPictureFile(file: File): boolean {
  return file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|heic|heif)$/i.test(file.name)
}
export interface ShelfBook { readonly id: string; readonly name: string; readonly kind: string; readonly pages: number; readonly scanTodo: readonly number[]; readonly blank: number; readonly addedAt: string }
export interface StudyTopicBrief { readonly sessionId: string; readonly title: string; readonly mode?: string | undefined; readonly deletedAt?: string | undefined }
export type DisplayProgress = ProgressState | 'not-started'
export const PROGRESS_LABEL: Readonly<Record<DisplayProgress, string>> = { 'not-started': '未开始', learning: '学习中', done: '已学完', review: '待复习' }
/** 旧粗粒度蓝图（叶子不是知识点、或没拆到知识点层）需要在界面提示升级重生成。 */
export function needsPointLevelUpgrade(blueprint: Blueprint | undefined): boolean {
  if (!blueprint) return false
  const byId = new Map<string, BlueprintNode>(blueprint.nodes.map((node) => [node.id, node]))
  const hasChild = new Set(blueprint.nodes.map((node) => node.parentId).filter((id): id is string => typeof id === 'string' && byId.has(id)))
  const points = blueprint.nodes.filter((node) => node.kind === 'point')
  if (points.length === 0) return true
  return blueprint.nodes.some((node) => node.kind === 'point' ? hasChild.has(node.id) : !hasChild.has(node.id) || node.prereqIds.length > 0)
}

const BUSY_LABELS: Readonly<Record<string, string>> = {
  audit: '正在全量阅读资料并做体检（资料多时会分块调用模型）…',
  blueprint: '正在使用阅读结果生成知识蓝图…',
  exam: '正在分析往年卷并关联知识点…',
  'research:': '正在执行已批准的联网补查（可能需要 1–3 分钟）…',
  load: '正在读取…', list: '正在读取…', create: '正在创建…',
  upload: '正在读取并保存资料…', confirm: '正在生成课程路线…',
  edit: '正在校验并保存修改…', replan: '正在按新权重重排路线…', undo: '正在撤销…',
  'gap:': '正在保存你的选择…', intake: '正在保存学习目标…', delete: '正在删除当前设计…',
  'start-course': '正在生成正式课程并打开学习…', 'chapter-order': '正在调整章节顺序并重排路线…',
  'research-plan': '正在准备联网补查计划…', 'material-scope': '正在保存资料参与范围…',
  import: '正在上传并读取资料…', ocr: '正在用模型识别未读页（可能需要几分钟）…',
  link: '正在绑定到原有课程/白板…',
}

export const advancedBusyLabel = (busy: string | null): string | null =>
  busy === null ? null : (BUSY_LABELS[busy] ?? Object.entries(BUSY_LABELS).find(([key]) => key.endsWith(':') && busy.startsWith(key))?.[1] ?? null)

/** 界面上只用来决定是否显示“分析往年卷”入口；真正的资格由宿主再次核对。 */
export function hasActivePastExam(design: AdvancedDesign): boolean {
  const active = design.materials.length > 10 && design.materialSelection === 'first10' ? design.materials.slice(0, 10) : design.materials
  return active.some((material) => {
    const role = material.role !== 'auto' ? material.role : design.audit?.materials.find((entry) => entry.name === material.name)?.role
    return role === 'past-exam'
  })
}
