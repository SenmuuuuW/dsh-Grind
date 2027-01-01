/** 章节排序：顶层模块按整章上下移动，章节内的知识点、权重与时间占比保持不变。 */
import type { ReactNode } from 'react'
import { useState } from 'react'

import { chapterLinksOf, chapterOrderIssues, chaptersOf, effectiveChapterOrder, suggestedChapterOrder } from '../../model/advanced-chapters.js'
import type { ChapterInfo } from '../../model/advanced-chapters.js'
import type { AdvancedController } from './use-advanced.js'

export function ChapterOrder({ adv }: { readonly adv: AdvancedController }): ReactNode {
  const [reason, setReason] = useState<string | null>(null)
  const bp = adv.bp
  if (bp === undefined) return null
  const chapters = chaptersOf(bp)
  if (chapters.length < 2) return null
  const byId = new Map(chapters.map((chapter) => [chapter.id, chapter]))
  const effective = effectiveChapterOrder(bp, adv.design?.chapterOrder) ?? chapters.map((chapter) => chapter.id)
  const ordered: ChapterInfo[] = effective.map((id) => byId.get(id)).filter((chapter): chapter is ChapterInfo => chapter !== undefined)
  for (const chapter of chapters) if (!ordered.some((one) => one.id === chapter.id)) ordered.push(chapter)
  const suggested = suggestedChapterOrder(bp)
  const links = chapterLinksOf(bp)
  const issueFor = (index: number, direction: -1 | 1): string | undefined => {
    const target = index + direction
    if (target < 0 || target >= ordered.length) return undefined
    const next = ordered.map((chapter) => chapter.id)
    ;[next[index], next[target]] = [next[target]!, next[index]!]
    return chapterOrderIssues(bp, next)[0]
  }
  const move = (index: number, direction: -1 | 1): void => {
    const target = index + direction
    if (adv.busy !== null || target < 0 || target >= ordered.length) return
    const issue = issueFor(index, direction)
    if (issue !== undefined) { setReason(issue); return }
    const next = ordered.map((chapter) => chapter.id)
    ;[next[index], next[target]] = [next[target]!, next[index]!]
    setReason(null)
    adv.saveChapterOrder(next)
  }
  const currentIds = ordered.map((chapter) => chapter.id).join(',')
  const suggestedIds = suggested?.join(',')
  return (
    <div className="dt2-adv-chapter-sort">
      <div className="dt2-adv-row">
        <b>章节排序（整章移动）</b>
        <span className="dt2-adv-muted">只调整章节先后，章节内的知识点、权重和时间占比不变；章节内先修仍按原规则排序。上下移动后立即保存；已有路线会重排，未学课节重新安排，已开始课节保持不变。</span>
      </div>
      {suggested === undefined && <p className="dt2-adv-warn">当前跨章节先修关系无法让章节保持整块排列，路线仍按知识点先修顺序生成，章节排序暂不能应用。</p>}
      {reason !== null && <p className="dt2-adv-warn" role="status">不能这样移动：{reason}</p>}
      <ol className="dt2-adv-chapter-list">
        {ordered.map((chapter, index) => {
          const upIssue = issueFor(index, -1)
          const downIssue = issueFor(index, 1)
          return (
            <li key={chapter.id} className="dt2-adv-chapter-item">
              <span className="dt2-adv-chapter-title">{index + 1}. {chapter.title}</span>
              <small className="dt2-adv-muted">{chapter.pointCount} 个知识点</small>
              <button type="button" className="dt2-adv-btn dt2-adv-btn-small" title={upIssue} data-blocked={upIssue === undefined ? undefined : 'true'} aria-label={`上移 ${chapter.title}`} disabled={adv.busy !== null || index === 0} onClick={() => move(index, -1)}>↑</button>
              <button type="button" className="dt2-adv-btn dt2-adv-btn-small" title={downIssue} data-blocked={downIssue === undefined ? undefined : 'true'} aria-label={`下移 ${chapter.title}`} disabled={adv.busy !== null || index === ordered.length - 1} onClick={() => move(index, 1)}>↓</button>
            </li>
          )
        })}
      </ol>
      {adv.design?.chapterOrder !== undefined && suggested !== undefined && currentIds !== suggestedIds && (
        <div className="dt2-adv-row">
          <button type="button" className="dt2-adv-btn dt2-adv-btn-small dt2-adv-btn-quiet" disabled={adv.busy !== null} onClick={() => adv.saveChapterOrder(suggested)}>恢复按先修的默认顺序</button>
        </div>
      )}
      <details className="dt2-adv-prereq">
        <summary>跨章节先修审阅（已声明 {links.length} 条）</summary>
        {links.length === 0
          ? <p className="dt2-adv-warn">当前蓝图没有声明任何跨章节先修关系。如果学科上确实有先后依赖（例如三角函数基础先于导数），请先检查并补上；程序不会自动发现遗漏。</p>
          : <ul className="dt2-adv-prereq-list">{links.map((link, index) => (
            <li key={`${link.fromChapterId}-${link.toChapterId}-${index}`}><b>{link.toChapterTitle}</b> 的「{link.pointTitle}」依赖 <b>{link.fromChapterTitle}</b> 的「{link.prereqTitle}」</li>
          ))}</ul>}
        <p className="dt2-adv-muted">这里只列出已经声明的先修关系；缺失或写错的学科先修仍需要你人工核对。</p>
      </details>
    </div>
  )
}
