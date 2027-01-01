/** 把知识点级增强路线发布成原课程引擎的正式课程；资料挂接、页面映射和进度都走原课程。 */
import { AdvancedError, activeMaterials, allowedWebUrls, blueprintIssues } from '../../model/advanced.js'
import type { AdvancedDesign, AdvancedMaterial, Blueprint, MaterialRole, ProgressState, RouteModule } from '../../model/advanced.js'
import type { CourseBook, Span } from '../../model/book/types.js'
import { localDay } from '../../model/course/types.js'
import type { PlanArgs } from '../../model/course/schema.js'
import type { PlanLesson } from '../../model/course/types.js'
import { broughtBooks } from '../book/mount.js'
import type { BookSide } from '../book/mount.js'
import type { CourseStore } from '../course/store.js'

type RawLesson = PlanArgs['lessons'][number]

export interface RescheduleOutcome {
  readonly updated: boolean
  readonly reason: 'no-course' | 'course-unavailable' | 'no-plan' | 'points-changed' | 'no-unlearned' | 'rescheduled'
  readonly preservedStarted: number
  readonly scheduled: number
}

interface MaterialLink {
  readonly books: CourseBook[]
  readonly byName: Map<string, CourseBook>
  readonly warnings: string[]
}

function roleOf(design: AdvancedDesign, material: AdvancedMaterial): MaterialRole | 'auto' {
  if (material.role !== 'auto') return material.role
  return design.audit?.materials.find((entry) => entry.name === material.name)?.role ?? 'auto'
}

/** 不加进课堂的原因；正常教材/讲义/考纲/习题返回 undefined。 */
function holdBackReason(design: AdvancedDesign, material: AdvancedMaterial): string | undefined {
  if (material.bookId === undefined) return '是旧版仅规划资料，没有书库关联，未挂入课堂；请重新上传或关联书库。'
  const role = roleOf(design, material)
  if (role === 'past-exam') return '按往年卷/试卷处理，只用于规划，未自动挂成课堂教材（避免把卷子当课文讲或提前亮答案）。'
  if (role === 'paper' && design.kind !== 'paper') return '是论文资料，当前不是读论文课程，未自动挂成课堂教材。'
  return undefined
}

function bookById(books: readonly CourseBook[]): Map<string, CourseBook> {
  return new Map(books.map((book) => [book.id, book]))
}

function booksByName(design: AdvancedDesign, books: readonly CourseBook[]): Map<string, CourseBook> {
  const byId = bookById(books)
  const out = new Map<string, CourseBook>()
  for (const material of activeMaterials(design)) {
    if (material.bookId === undefined) continue
    const book = byId.get(material.bookId)
    if (book) out.set(material.name, book)
  }
  return out
}

/**
 * 从当前设计的参与资料里找出可挂入课堂的书。
 * 旧版无书库引用的资料、试卷、非论文课的论文，以及 OCR 未完成/书库缺失的书都不硬挂；返回可见警告。
 */
async function linkMaterials(design: AdvancedDesign, shelf: BookSide | undefined): Promise<MaterialLink> {
  const warnings: string[] = []
  const active = activeMaterials(design)
  if (!shelf) {
    const hasLinked = active.some((material) => material.bookId !== undefined)
    for (const material of active) {
      if (material.bookId === undefined) warnings.push(`资料「${material.name}」是旧版仅规划资料，没有书库关联，未挂入课堂；请重新上传或关联书库。`)
    }
    if (hasLinked) warnings.push('原书库服务暂时不可用，本次没有把资料挂进课堂；请稍后重新确认或重排。')
    return { books: [], byName: new Map(), warnings }
  }
  const wanted: { readonly id: string; readonly picks: readonly Span[]; readonly article?: true | undefined }[] = []
  const wantedByName = new Map<string, string>()
  const seen = new Set<string>()
  for (const material of active) {
    const held = holdBackReason(design, material)
    if (held) { warnings.push(`资料「${material.name}」${held}`); continue }
    const id = material.bookId
    if (id === undefined) continue
    const book = await shelf.books.get(id)
    if (!book) { warnings.push(`资料「${material.name}」在书库里已找不到，未挂入课堂。`); continue }
    const unread = book.scan?.todo.length ?? 0
    if (unread > 0) {
      warnings.push(`资料「${material.name}」还有 ${unread} 页未识别，暂未挂入课堂；请先完成扫描页识别，再重新确认或重排。`)
      continue
    }
    if (seen.has(book.id)) continue
    seen.add(book.id)
    const article = roleOf(design, material) === 'paper'
    wanted.push({ id: book.id, picks: [[1, book.pages]], ...(article ? { article: true as const } : {}) })
    wantedByName.set(material.name, book.id)
  }
  if (wanted.length === 0) return { books: [], byName: new Map(), warnings }
  const books = await broughtBooks(shelf, wanted)
  if (!books) {
    warnings.push('书库资料在挂接时发生变化，部分资料未能挂入课堂；请刷新后重试。')
    return { books: [], byName: new Map(), warnings }
  }
  const byId = bookById(books)
  const byName = new Map<string, CourseBook>()
  for (const [name, id] of wantedByName) {
    const book = byId.get(id)
    if (book) byName.set(name, book)
  }
  return { books, byName, warnings: warnings.slice(0, 16) }
}

function rawLessonOf(
  blueprint: Blueprint | undefined,
  moduleTitle: string,
  lesson: RouteModule['lessons'][number],
  byName: ReadonlyMap<string, CourseBook>,
  fallbackBook: CourseBook | undefined,
): RawLesson | undefined {
  const nodeId = lesson.nodeIds[0]
  if (nodeId === undefined) return undefined
  const point = blueprint?.nodes.find((node) => node.id === nodeId)
  const prereqTitles = point?.prereqIds.map((pid) => blueprint?.nodes.find((node) => node.id === pid)?.title ?? pid).join('、') || '无'
  let material = fallbackBook
  for (const source of point?.sources ?? []) {
    if (!['material', 'syllabus', 'exam'].includes(source.kind)) continue
    const found = byName.get(source.ref)
    if (found) { material = found; break }
  }
  return {
    kind: 'lesson', title: lesson.title,
    goal: `掌握知识点：${point?.title ?? lesson.title}`,
    points: [`${point?.title ?? lesson.title}（${lesson.weight} 类；建议时间占比 ${point?.timeShare ?? 0}%；先修：${prereqTitles}）`],
    minutes: Math.min(90, Math.max(5, lesson.minutes)), day: Math.max(1, lesson.day), unit: moduleTitle,
    ...(material ? { pages: { book: material.id, from: 1, to: material.pages } } : {}),
  }
}

function sameSet(left: ReadonlySet<string>, right: ReadonlySet<string>): boolean {
  return left.size === right.size && [...left].every((value) => right.has(value))
}

function sameBooks(left: readonly CourseBook[] | undefined, right: readonly CourseBook[]): boolean {
  return JSON.stringify(left ?? []) === JSON.stringify(right)
}

/** 校验蓝图是完整知识点级并发布正式课程；写回 design.enhancedCourse。 */
export async function prepareEnhancedCourse(design: AdvancedDesign, courses: CourseStore | undefined, sessionId: string, nowIso: () => string, shelf?: BookSide): Promise<void> {
  if (!courses) throw new AdvancedError('course-unavailable', '原课程服务不可用，无法生成正式课程。', 503)
  if (!design.blueprint || design.blueprint.status !== 'confirmed' || design.route === undefined) throw new AdvancedError('not-confirmed', '请先确认权重并生成路线，再生成正式课程。', 409)
  const issues = blueprintIssues(design.blueprint, { allowedWebUrls: allowedWebUrls(design), allowedMaterialNames: activeMaterials(design).map((material) => material.name) })
  if (issues.length > 0) throw new AdvancedError('invalid-blueprint', `当前蓝图不是完整知识点级蓝图，请重新生成并确认后再开始学习：${issues.join('；')}`, 422, issues)
  const started = await startEnhancedCourse(design, courses, sessionId, nowIso, shelf)
  design.enhancedCourse = {
    sessionId, lessonToNode: started.map, createdAt: nowIso(),
    attachedBooks: started.bookIds,
    ...(started.warnings.length > 0 ? { warnings: started.warnings } : {}),
  }
}

export async function startEnhancedCourse(design: AdvancedDesign, courses: CourseStore, sessionId: string, nowIso: () => string, shelf?: BookSide): Promise<{ readonly map: Readonly<Record<string, string>>; readonly bookIds: readonly string[]; readonly warnings: readonly string[] }> {
  if (courses.has(sessionId)) throw new AdvancedError('conflict', '这个会话已经有一门课程，请换一个空白会话再开始。', 409)
  const link = await linkMaterials(design, shelf)
  const route: readonly RouteModule[] = design.route ?? []
  const lessons: PlanLesson[] = []
  const lessonToNode: Record<string, string> = {}
  let index = 0
  for (const module of route) {
    for (const lesson of module.lessons) {
      const raw = rawLessonOf(design.blueprint, module.moduleTitle, lesson, link.byName, link.books[0])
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
      advanced: true,
      ...(link.books.length > 0 ? { books: link.books } : {}),
    }))
  } catch (error) {
    await courses.erase(sessionId).catch(() => undefined)
    throw error
  }
  return { map: lessonToNode, bookIds: link.books.map((book) => book.id), warnings: link.warnings }
}

/**
 * 改了权重或章节顺序后，只重排正式课程里「还没开始」的课节：
 * 已开始/已学完的课节及其书页、听课和小测记录保持原样；未开始课节由原课程引擎的 setPlan 重建。
 * 同时同步参与本次蓝图的书，保留已开始课节还在使用的旧书。知识点集合变化时不硬改旧课程。
 */
export async function rescheduleEnhancedCourse(design: AdvancedDesign, blueprint: Blueprint, route: readonly RouteModule[], courses: CourseStore | undefined, shelf?: BookSide): Promise<RescheduleOutcome> {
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
  const newLink = await linkMaterials(design, shelf)
  const startedBooks = new Set<string>()
  for (const lesson of view.lessons) if (lesson.started && lesson.pages) startedBooks.add(lesson.pages.book)
  const mergedMap = new Map<string, CourseBook>()
  for (const book of newLink.books) mergedMap.set(book.id, book)
  for (const book of view.course.books ?? []) if (startedBooks.has(book.id) && !mergedMap.has(book.id)) mergedMap.set(book.id, book)
  const merged = [...mergedMap.values()]
  const byName = booksByName(design, merged)
  const fallback = merged[0]

  for (const module of route) {
    for (const lesson of module.lessons) {
      const nodeId = lesson.nodeIds[0]
      if (nodeId === undefined || startedNodes.has(nodeId)) continue
      const raw = rawLessonOf(blueprint, module.moduleTitle, lesson, byName, fallback)
      if (!raw) continue
      pendingLessons.push(raw)
      pendingNodes.push(nodeId)
    }
  }
  if (pendingLessons.length === 0) {
    design.enhancedCourse = { ...link, attachedBooks: merged.map((book) => book.id), warnings: newLink.warnings }
    return { updated: false, reason: 'no-unlearned', preservedStarted: startedIds.size, scheduled: 0 }
  }

  const before = view.course.books
  const changed = !sameBooks(before, merged)
  if (changed) {
    await courses.change(link.sessionId, () => ({ books: merged.length > 0 ? merged : undefined }))
  }
  let after
  try {
    after = await courses.setPlan(link.sessionId, {
      note: '由深度学习设计按新权重/章节顺序重排：已开始的课节保持不变，未开始的课节按新的知识点路线重新安排。',
      lessons: pendingLessons,
    })
  } catch (error) {
    if (changed) await courses.change(link.sessionId, () => ({ books: before })).catch(() => undefined)
    throw error
  }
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
  design.enhancedCourse = { ...link, lessonToNode: mapping, attachedBooks: merged.map((book) => book.id), warnings: newLink.warnings }
  return { updated: true, reason: 'rescheduled', preservedStarted: startedIds.size, scheduled: pendingNodes.length }
}

/** 路线更新后同步正式课程：未学部分重排；知识点集合/课程结构已变或无法读取时断开旧映射，要求重新生成正式课程。 */
export async function syncEnhancedCourse(design: AdvancedDesign, blueprint: Blueprint, route: readonly RouteModule[], courses: CourseStore | undefined, shelf?: BookSide): Promise<void> {
  if (design.enhancedCourse === undefined) return
  const outcome = await rescheduleEnhancedCourse(design, blueprint, route, courses, shelf)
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
