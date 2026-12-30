/** 章节（顶层模块）顺序：整章作为一块移动，不改章节内知识点、权重与时间占比。宿主路线与浏览器端共用。 */
import type { Blueprint, BlueprintNode } from './advanced-schema.js'

export interface ChapterInfo {
  readonly id: string
  readonly title: string
  readonly pointCount: number
}

export interface ChapterLinkInfo {
  readonly fromChapterId: string
  readonly fromChapterTitle: string
  readonly toChapterId: string
  readonly toChapterTitle: string
  readonly pointTitle: string
  readonly prereqTitle: string
}

interface ChapterLink {
  readonly from: string
  readonly to: string
  readonly dependentTitle: string
  readonly prereqTitle: string
}

interface ChapterModel {
  readonly chapters: readonly ChapterInfo[]
  readonly links: readonly ChapterLink[]
}

function rootOf(node: BlueprintNode, byId: ReadonlyMap<string, BlueprintNode>): BlueprintNode {
  let cursor = node
  const seen = new Set<string>([node.id])
  while (cursor.parentId) {
    const parent = byId.get(cursor.parentId)
    if (!parent || seen.has(parent.id)) break
    seen.add(parent.id)
    cursor = parent
  }
  return cursor
}

function chapterModelOf(blueprint: Blueprint): ChapterModel {
  const byId = new Map(blueprint.nodes.map((node) => [node.id, node]))
  const chapterIds = new Set(blueprint.nodes
    .filter((node) => node.kind === 'module' && rootOf(node, byId).id === node.id)
    .map((node) => node.id))
  const counts = new Map<string, number>()
  const links: ChapterLink[] = []
  for (const node of blueprint.nodes) {
    if (node.kind !== 'point') continue
    const target = rootOf(node, byId)
    if (chapterIds.has(target.id)) counts.set(target.id, (counts.get(target.id) ?? 0) + 1)
    for (const prereqId of node.prereqIds) {
      const prereq = byId.get(prereqId)
      if (!prereq || prereq.kind !== 'point') continue
      const source = rootOf(prereq, byId)
      if (source.id !== target.id && chapterIds.has(source.id) && chapterIds.has(target.id)) {
        links.push({ from: source.id, to: target.id, dependentTitle: node.title, prereqTitle: prereq.title })
      }
    }
  }
  const chapters = blueprint.nodes
    .filter((node) => chapterIds.has(node.id))
    .map((node) => ({ id: node.id, title: node.title, pointCount: counts.get(node.id) ?? 0 }))
  return { chapters, links }
}

/** 当前蓝图的顶层章节（按蓝图原始顺序）。 */
export function chaptersOf(blueprint: Blueprint): ChapterInfo[] {
  return [...chapterModelOf(blueprint).chapters]
}

/** 所有已声明的跨章节先修关系（逐条知识点依赖），供界面列出来让学习者审阅。 */
export function chapterLinksOf(blueprint: Blueprint): ChapterLinkInfo[] {
  const { chapters, links } = chapterModelOf(blueprint)
  const titles = new Map(chapters.map((chapter) => [chapter.id, chapter.title]))
  return links.map((link) => ({
    fromChapterId: link.from, fromChapterTitle: titles.get(link.from) ?? link.from,
    toChapterId: link.to, toChapterTitle: titles.get(link.to) ?? link.to,
    pointTitle: link.dependentTitle, prereqTitle: link.prereqTitle,
  }))
}

/**
 * 校验手动章节顺序：必须包含每个顶层章节且不重复，同时不能把某章排到它跨章先修的前面。
 * 章节内部的知识点先修不受章节顺序影响，仍由路线生成时强制。
 */
export function chapterOrderIssues(blueprint: Blueprint, order: readonly string[]): string[] {
  const { chapters, links } = chapterModelOf(blueprint)
  const ids = new Set(chapters.map((chapter) => chapter.id))
  const unique = new Set(order)
  if (order.length !== chapters.length || unique.size !== chapters.length || [...ids].some((id) => !unique.has(id)) || [...unique].some((id) => !ids.has(id))) {
    return ['章节顺序必须恰好包含当前蓝图的每个顶层章节，不能多、不能少、不能重复。']
  }
  const rank = new Map(order.map((id, index) => [id, index]))
  const titles = new Map(chapters.map((chapter) => [chapter.id, chapter.title]))
  const seen = new Set<string>()
  const issues: string[] = []
  for (const link of links) {
    if ((rank.get(link.from) ?? 0) <= (rank.get(link.to) ?? 0)) continue
    const issue = `章节「${titles.get(link.from) ?? link.from}」必须排在「${titles.get(link.to) ?? link.to}」之前：知识点「${link.dependentTitle}」依赖「${link.prereqTitle}」`
    if (seen.has(issue)) continue
    seen.add(issue)
    issues.push(issue)
  }
  return issues.length > 8 ? [...issues.slice(0, 8), `……还有 ${issues.length - 8} 条跨章节先修要求未满足`] : issues
}

/** 按跨章节先修关系自动给章节排序（同层按蓝图原始顺序）；章节间先修成环时返回 undefined。 */
export function suggestedChapterOrder(blueprint: Blueprint): string[] | undefined {
  const { chapters, links } = chapterModelOf(blueprint)
  if (chapters.length === 0) return undefined
  const index = new Map(chapters.map((chapter, position) => [chapter.id, position]))
  const needs = new Map<string, Set<string>>(chapters.map((chapter) => [chapter.id, new Set<string>()]))
  for (const link of links) needs.get(link.to)?.add(link.from)
  const dependents = new Map<string, string[]>(chapters.map((chapter) => [chapter.id, []]))
  const indegree = new Map<string, number>()
  for (const chapter of chapters) {
    const requires = needs.get(chapter.id) ?? new Set<string>()
    indegree.set(chapter.id, requires.size)
    for (const from of requires) dependents.get(from)?.push(chapter.id)
  }
  const ready = chapters.filter((chapter) => (indegree.get(chapter.id) ?? 0) === 0).map((chapter) => chapter.id)
  const ordered: string[] = []
  while (ready.length > 0) {
    ready.sort((left, right) => (index.get(left) ?? 0) - (index.get(right) ?? 0))
    const id = ready.shift()
    if (id === undefined) break
    ordered.push(id)
    for (const dependent of dependents.get(id) ?? []) {
      const next = (indegree.get(dependent) ?? 0) - 1
      indegree.set(dependent, next)
      if (next === 0) ready.push(dependent)
    }
  }
  return ordered.length === chapters.length ? ordered : undefined
}

/** 实际采用的章节顺序：手动顺序合法就用手动顺序，否则退回按先修自动建议的顺序。 */
export function effectiveChapterOrder(blueprint: Blueprint, requested?: readonly string[]): string[] | undefined {
  if (requested !== undefined && chapterOrderIssues(blueprint, requested).length === 0) return [...requested]
  return suggestedChapterOrder(blueprint)
}

/** 仅用于展示：按章节顺序重排节点列表，章节内保持原相对顺序，不修改蓝图数据本身。 */
export function nodesByChapterOrder(blueprint: Blueprint, requested?: readonly string[]): BlueprintNode[] {
  const order = effectiveChapterOrder(blueprint, requested)
  if (order === undefined) return [...blueprint.nodes]
  const byId = new Map(blueprint.nodes.map((node) => [node.id, node]))
  const rank = new Map(order.map((id, position) => [id, position]))
  return blueprint.nodes
    .map((node, position) => ({ node, position, rank: rank.get(rootOf(node, byId).id) ?? order.length }))
    .sort((left, right) => left.rank - right.rank || left.position - right.position)
    .map(({ node }) => node)
}
