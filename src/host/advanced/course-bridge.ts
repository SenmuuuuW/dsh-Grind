/** 把知识点级增强路线发布成原课程引擎的正式课程：每节课对应一个知识点，实际教学/小测/复习与进度沿用原引擎。 */
import { AdvancedError, allowedWebUrls, blueprintIssues } from '../../model/advanced.js'
import type { AdvancedDesign, Blueprint, ProgressState, RouteModule } from '../../model/advanced.js'
import { localDay } from '../../model/course/types.js'
import type { PlanArgs } from '../../model/course/schema.js'
import type { PlanLesson } from '../../model/course/types.js'
import type { CourseStore } from '../course/store.js'

type RawLesson = PlanArgs['lessons'][number]

export interface RescheduleOutcome {
  readonly updated: boolean
  readonly reason: 'no-course' | 'course-unavailable' | 'no-plan' | 'points-changed' | 'no-unlearned' | 'rescheduled'
  readonly preservedStarted: number
  readonly scheduled: number
}

function rawLessonOf(blueprint: Blueprint | undefined, moduleTitle: string, lesson: RouteModule['lessons'][number]): RawLesson | undefined {
  const nodeId = lesson.nodeIds[0]
  if (nodeId === undefined) return undefined
  const point = blueprint?.nodes.find((node) => node.id === nodeId)
  const prereqTitles = point?.prereqIds.map((pid) => blueprint?.nodes.find((node) => node.id === pid)?.title ?? pid).join('、') || '无'
  return {
    kind: 'lesson', title: lesson.title,
    goal: `掌握知识点：${point?.title ?? lesson.title}`,
    points: [`${point?.title ?? lesson.title}（${lesson.weight} 类；建议时间占比 ${point?.timeShare ?? 0}%；先修：${prereqTitles}）`],
    minutes: Math.min(90, Math.max(5, lesson.minutes)), day: Math.max(1, lesson.day), unit: moduleTitle,
  }
}

function sameSet(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
  return left.size === right.size && [...left].every((value) => right.has(value))
}

/** 校验蓝图是完整知识点级并发布正式课程；写回 design.enhancedCourse。 */
export async function prepareEnhancedCourse(design: AdvancedDesign, courses: CourseStore | undefined, sessionId: string, nowIso: () => string): Promise<void> {
  if (!courses) throw new AdvancedError('course-unavailable', '原课程服务不可用，无法生成正式课程。', 503)
  if (!design.blueprint || design.blueprint.status !== 'confirmed' || design.route === undefined) throw new AdvancedError('not-confirmed', '请先确认权重并生成路线，再生成正式课程。', 409)
  const issues = blueprintIssues(design.blueprint, { allowedWebUrls: allowedWebUrls(design), allowedMaterialNames: design.materials.map((material) => material.name) })
  if (issues.length > 0) throw new AdvancedError('invalid-blueprint', `当前蓝图不是完整知识点级蓝图，请重新生成并确认后再开始学习：${issues.join('；')}`, 422, issues)
  const map = await startEnhancedCourse(design, courses, sessionId, nowIso)
  design.enhancedCourse = { sessionId, lessonToNode: map, createdAt: nowIso() }
}

export async function startEnhancedCourse(design: AdvancedDesign, courses: CourseStore, sessionId: string, nowIso: () => string): Promise<Readonly<Record<string, string>>> {
  if (courses.has(sessionId)) throw new AdvancedError('conflict', '这个会话已经有一门课程，请换一个空白会话再开始。', 409)
  const route: readonly RouteModule[] = design.route ?? []
  const lessons: PlanLesson[] = []
  const lessonToNode: Record<string, string> = {}
  let index = 0
  for (const module of route) {
    for (const lesson of module.lessons) {
      const raw = rawLessonOf(design.blueprint, module.moduleTitle, lesson)
      const nodeId = lesson.nodeIds[0]
      if (!raw || nodeId === undefined) continue
      index += 1
      const id = `l${index}`
      lessons.push({ id, ...raw })
      lessonToNode[id] = nodeId
    }
  }
  if (lessons.length === 0) throw new AdvancedError('invalid-route', '路线为空，无法生成正式课程。', 409)
  await courses.start({ sessionId, kind: design.kind, topic: design.topic, locale: design.locale })
  try {
    await courses.change(sessionId, () => ({
      basics: [{ question: '学习方式', answer: '由深度学习设计确认的知识点蓝图生成' }],
      plan: { rev: 1, note: '由深度学习设计确认蓝图生成：每个知识点对应一节课', lessons, by: 'tutor' },
      confirmedAt: nowIso(),
      startOn: localDay(),
      lastLesson: lessons.length,
    }))
  } catch (error) {
    await courses.erase(sessionId).catch(() => undefined)
    throw error
  }
  return lessonToNode
}

/**
 * 改了权重或章节顺序后，只重排正式课程里「还没开始」的课节：
 * 已开始/已学完的课节及其记录保持原样，未开始课节由原课程引擎的 setPlan 重建（新节挂在已开始课节之后）。
 * 如果知识点集合已经变了（例如重新生成了蓝图），不在这里硬改旧课程，返回 points-changed 让上层断开映射、要求生成新正式课程。
 */
export async function rescheduleEnhancedCourse(design: AdvancedDesign, blueprint: Blueprint, route: readonly RouteModule[], courses: CourseStore | undefined): Promise<RescheduleOutcome> {
  const link = design.enhancedCourse
  if (!link) return { updated: false, reason: 'no-course', preservedStarted: 0, scheduled: 0 }
  if (!courses) return { updated: false, reason: 'course-unavailable', preservedStarted: 0, scheduled: 0 }
  const view = courses.view(link.sessionId)
  if (!view?.course.plan) return { updated: false, reason: 'no-plan', preservedStarted: 0, scheduled: 0 }

  const routeNodes: string[] = []
  for (const module of route) for (const lesson of module.lessons) if (lesson.nodeIds[0] !== undefined) routeNodes.push(lesson.nodeIds[0])
  if (!sameSet(new Set(Object.values(link.lessonToNode)), new Set(routeNodes))) {
    return { updated: false, reason: 'points-changed', preservedStarted: 0, scheduled: 0 }
  }

  const startedIds = new Set(view.lessons.filter((lesson) => lesson.started).map((lesson) => lesson.id))
  const startedNodes = new Set<string>()
  for (const lessonId of startedIds) {
    const nodeId = link.lessonToNode[lessonId]
    if (nodeId !== undefined) startedNodes.add(nodeId)
  }

  const pendingLessons: RawLesson[] = []
  const pendingNodes: string[] = []
  for (const module of route) {
    for (const lesson of module.lessons) {
      const nodeId = lesson.nodeIds[0]
      if (nodeId === undefined || startedNodes.has(nodeId)) continue
      const raw = rawLessonOf(blueprint, module.moduleTitle, lesson)
      if (!raw) continue
      pendingLessons.push(raw)
      pendingNodes.push(nodeId)
    }
  }
  if (pendingLessons.length === 0) return { updated: false, reason: 'no-unlearned', preservedStarted: startedIds.size, scheduled: 0 }

  const after = await courses.setPlan(link.sessionId, {
    note: '由深度学习设计按新权重/章节顺序重排：已开始的课节保持不变，未开始的课节按新的知识点路线重新安排。',
    lessons: pendingLessons,
  })
  const newLessonIds = after.lessons.filter((lesson) => !startedIds.has(lesson.id)).map((lesson) => lesson.id)
  if (newLessonIds.length !== pendingNodes.length) {
    throw new AdvancedError('reschedule-mismatch', '重排后的未学课节数量与未学知识点数量不一致，未更新知识点进度映射。', 500)
  }
  const mapping: Record<string, string> = {}
  for (const lessonId of startedIds) {
    const nodeId = link.lessonToNode[lessonId]
    if (nodeId !== undefined) mapping[lessonId] = nodeId
  }
  newLessonIds.forEach((lessonId, index) => {
    const nodeId = pendingNodes[index]
    if (nodeId !== undefined) mapping[lessonId] = nodeId
  })
  design.enhancedCourse = { ...link, lessonToNode: mapping }
  return { updated: true, reason: 'rescheduled', preservedStarted: startedIds.size, scheduled: pendingNodes.length }
}

/** 路线更新后同步正式课程：未学部分重排；知识点集合/课程结构已变或无法读取时断开旧映射，要求重新生成正式课程。 */
export async function syncEnhancedCourse(design: AdvancedDesign, blueprint: Blueprint, route: readonly RouteModule[], courses: CourseStore | undefined): Promise<void> {
  if (design.enhancedCourse === undefined) return
  const outcome = await rescheduleEnhancedCourse(design, blueprint, route, courses)
  if (outcome.reason === 'points-changed' || outcome.reason === 'no-plan' || outcome.reason === 'course-unavailable') delete design.enhancedCourse
}

export function progressOfCourse(courses: CourseStore | undefined, design: AdvancedDesign): { progress: Record<string, ProgressState>; lessons: { lessonId: string; nodeId: string; title: string; started: boolean; done: boolean; state: ProgressState | 'not-started' }[] } {
  const progress: Record<string, ProgressState> = {}
  const rows: { lessonId: string; nodeId: string; title: string; started: boolean; done: boolean; state: ProgressState | 'not-started' }[] = []
  const link = design.enhancedCourse
  if (!link || !courses) return { progress, lessons: rows }
  const view = courses.view(link.sessionId)
  for (const [lessonId, nodeId] of Object.entries(link.lessonToNode)) {
    const lesson = view?.lessons.find((one) => one.id === lessonId)
    const done = lesson?.done === true
    const started = lesson?.started === true
    const wrong = lesson?.quiz?.items.some((item) => item.chosen !== undefined && item.chosen !== null && item.right !== undefined && item.chosen !== item.right) ?? false
    const state: ProgressState | 'not-started' = done ? (wrong ? 'review' : 'done') : started ? 'learning' : 'not-started'
    if (state !== 'not-started') progress[nodeId] = state
    rows.push({ lessonId, nodeId, title: lesson?.title ?? nodeId, started, done, state })
  }
  return { progress, lessons: rows }
}
