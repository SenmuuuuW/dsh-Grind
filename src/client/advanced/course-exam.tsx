/** 正式课程里的只读往年考点卡片；只在增强课程中显示，不改变原课程的教材/考试流程。 */
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'

import type { CourseExamView } from '../../model/advanced.js'
import { request } from '../request.js'
import { useCourse } from '../course/state.js'

const cache = new Map<string, { readonly at: number; readonly view: CourseExamView | null }>()

export function AdvancedExamCard({ lessonId }: { readonly lessonId: string }): ReactNode {
  const { sessionId } = useCourse()
  const [view, setView] = useState<CourseExamView | null>(() => {
    const hit = sessionId ? cache.get(sessionId) : undefined
    return hit && Date.now() - hit.at < 30_000 ? hit.view : null
  })
  useEffect(() => {
    if (!sessionId) return undefined
    let live = true
    const hit = cache.get(sessionId)
    if (hit && Date.now() - hit.at < 30_000) { setView(hit.view); return undefined }
    void request<{ readonly view: CourseExamView | null }>(`/course-exam?sessionId=${encodeURIComponent(sessionId)}`, { patience: 15_000 }, 'advanced')
      .then((reply) => {
        cache.set(sessionId, { at: Date.now(), view: reply.view })
        if (live) setView(reply.view)
      })
      .catch(() => { if (live) setView(null) })
    return () => { live = false }
  }, [sessionId])
  const lesson = view?.lessons.find((one) => one.lessonId === lessonId)
  if (!lesson || lesson.topics.length === 0) return null
  const pointTitles = view?.pointTitles ?? {}
  return (
    <details className="dt2-adv-course-exam" style={{ margin: '6px 0', padding: '8px 10px', border: '1px solid var(--dt2-line)', borderRadius: 10, background: 'var(--dt2-raised)' }}>
      <summary style={{ cursor: 'pointer', color: 'var(--dt2-accent-ink)' }}><b>往年考点（只读）</b> · {lesson.topics.length} 个考点</summary>
      <div style={{ display: 'grid', gap: 8, marginTop: 8 }}>
        {lesson.topics.map((topic) => (
          <article key={topic.id} style={{ padding: 8, borderRadius: 8, background: 'var(--dt2-bg)' }}>
            <b>{topic.name}</b>
            <div style={{ fontSize: 12, color: 'var(--dt2-muted)' }}>{topic.questionCount} 题 · {topic.paperCount}/{topic.totalPapers} 张卷 · {topic.marks === undefined ? '分值未完整识别' : `${topic.marks} 分`}{topic.shared ? ' · 有跨考点共用题' : ''}</div>
            {topic.links.length > 0 && (
              <div style={{ fontSize: 12, color: 'var(--dt2-muted)' }}>
                涉及知识点：{topic.links.map((link) => `${pointTitles[link.pointId] ?? link.pointId}${link.pointId === lesson.pointId ? '（本节）' : ''}${link.role === 'primary' ? '·主要' : '·相关'}`).join('、')}
              </div>
            )}
            <ul style={{ display: 'grid', gap: 5, margin: '6px 0 0', paddingLeft: 18, fontSize: 12 }}>
              {topic.questions.map((question) => (
                <li key={question.id}>
                  <b>{question.name}</b>{question.marks === undefined ? '' : ` · ${question.marks} 分`}
                  <div style={{ marginTop: 2, whiteSpace: 'pre-wrap', color: 'var(--dt2-muted)' }}>{question.text.slice(0, 400)}{question.text.length > 400 ? '…' : ''}</div>
                </li>
              ))}
            </ul>
          </article>
        ))}
      </div>
      <p style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--dt2-muted)' }}>这些是已上传往年卷的统计，不是对下次考试的预测；只读，不能在这里改考点或分值。</p>
    </details>
  )
}
