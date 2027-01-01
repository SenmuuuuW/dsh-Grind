/** 只读的往年考点图：与知识点蓝图并排显示，点击考点高亮它对应的知识点。 */
import type { ReactNode } from 'react'
import { useState } from 'react'

import { linksValidForPoints } from '../../model/advanced-exam.js'
import type { ExamTopicLink } from '../../model/advanced.js'
import { looseOf, pilesOf, questionName } from '../../model/book/exam.js'
import { hasActivePastExam } from './labels.js'
import type { AdvancedController } from './use-advanced.js'

function pointTitle(adv: AdvancedController, id: string): string {
  return adv.design?.blueprint?.nodes.find((node) => node.id === id)?.title ?? id
}

export function ExamSection({ adv }: { readonly adv: AdvancedController }): ReactNode {
  const { design, bp, busy, selectedId, setSelectedId, setConfirmAction } = adv
  const [openQuestion, setOpenQuestion] = useState<string | null>(null)
  if (!design) return null
  const exam = design.exam
  const hasPast = hasActivePastExam(design)
  if (!exam) {
    return (
      <section className="dt2-adv-section" data-adv-section="exam">
        <h3>往年考点（只读）</h3>
        <p className="dt2-adv-muted">{hasPast
          ? '还没有分析往年卷。分析后这里会列出考试题、考点、出现次数、卷数和分值；统计只读，不能手改。'
          : '还没有往年卷资料。先把往年卷上传到书库，并确认为“往年真题/试卷”（或完成资料体检让它被识别），才能拆题统计。'}</p>
        {hasPast && (
          <div className="dt2-adv-row">
            <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={busy !== null} onClick={() => setConfirmAction('exam')}>分析往年卷…</button>
            <span className="dt2-adv-muted">会额外调用模型；不会启用记忆检查或速通。</span>
          </div>
        )}
      </section>
    )
  }
  const pointIds = (bp?.nodes ?? []).filter((node) => node.kind === 'point').map((node) => node.id)
  const linksValid = linksValidForPoints(exam, pointIds)
  const links = linksValid ? (exam.links ?? []) : []
  const topics = pilesOf(exam.exam)
  const loose = looseOf(exam.exam)
  const marksMissing = topics.some((topic) => topic.marks === undefined)
  const examUsed = design.examUsedAt === exam.createdAt
  const chosen = selectedId
  return (
    <section className="dt2-adv-section" data-adv-section="exam">
      <h3>往年考点（只读）</h3>
      <p className="dt2-adv-muted">
        程序从 <b>{exam.exam.papers.length}</b> 张卷识别出 <b>{exam.exam.papers.reduce((sum, paper) => sum + paper.questions.length, 0)}</b> 道题，归成 <b>{topics.length}</b> 个考点。
        这些数字只代表已上传的往年卷，不代表下次考试。
      </p>
      {exam.warnings.length > 0 && <ul className="dt2-adv-list">{exam.warnings.map((warning) => <li key={warning} className="dt2-adv-warn">{warning}</li>)}</ul>}
      {!examUsed && <p className="dt2-adv-warn">当前知识蓝图还没有参考这份最新往年卷统计。可以重新生成蓝图；你手动改过的权重仍会保留。</p>}
      {!linksValid && <p className="dt2-adv-warn">{exam.linkError ?? '考点与知识点的关联需要重新生成：请重新分析往年卷或重新生成知识蓝图。'}</p>}
      {marksMissing && <p className="dt2-adv-warn">有些题没有识别出印刷分值，这些考点的总分无法完整相加；不会把缺失分值当成 0 分。</p>}
      {loose.length > 0 && <p className="dt2-adv-warn">另有 {loose.length} 道题没有归入任何考点，可在重新分析后重试；这些题不会计入考点次数。</p>}
      <div className="dt2-adv-row">
        <button type="button" className="dt2-adv-btn dt2-adv-btn-small" disabled={busy !== null} onClick={() => setConfirmAction('exam')}>重新分析往年卷…</button>
        <span className="dt2-adv-muted">只读；不能改题号、次数、卷数、分值或考点名称。</span>
      </div>
      <div className="dt2-adv-exam-map" aria-label="往年考点只读导图">
        {topics.length === 0 && <p className="dt2-adv-muted">没有识别出任何考点。</p>}
        {topics.map((pile) => {
          const own: readonly ExamTopicLink[] = links.filter((link) => link.topicId === pile.topic.id)
          const primary = own.find((link) => link.role === 'primary') ?? own[0]
          const linked = chosen !== null && own.some((link) => link.pointId === chosen)
          const open = openQuestion === pile.topic.id
          return (
            <article key={pile.topic.id} className="dt2-adv-exam-node" data-linked={linked ? 'true' : undefined} data-role={primary?.role}>
              <button type="button" className="dt2-adv-exam-title" aria-expanded={open} onClick={() => { setOpenQuestion(open ? null : pile.topic.id); if (primary) setSelectedId(primary.pointId) }}>
                <b>{pile.topic.name}</b>
                <small>{pile.times} 题 · {pile.papers.length}/{exam.exam.papers.length} 张卷 · {pile.marks === undefined ? '分值未完整识别' : `${pile.marks} 分`}{pile.topic.questions.some((id) => (exam.exam.topics ?? []).filter((topic) => topic.questions.includes(id)).length > 1) ? ' · 有跨考点共用题' : ''}</small>
              </button>
              {own.length > 0 ? (
                <div className="dt2-adv-exam-links">
                  <span>关联知识点：</span>
                  {own.map((link) => (
                    <button key={`${link.topicId}:${link.pointId}`} type="button" className={link.pointId === chosen ? 'dt2-adv-exam-link dt2-adv-exam-link-on' : 'dt2-adv-exam-link'} onClick={() => setSelectedId(link.pointId)} title={link.reason}>
                      {pointTitle(adv, link.pointId)}{link.role === 'primary' ? ' · 主要' : ' · 相关'}
                    </button>
                  ))}
                </div>
              ) : <small className="dt2-adv-muted">未关联到当前蓝图的知识点</small>}
              {open && (
                <ul className="dt2-adv-exam-questions">
                  {pile.topic.questions.map((id) => (
                    <li key={id}>
                      <b>{questionName(exam.exam, id, design.locale)}</b>
                      {exam.questionTexts[id] !== undefined && <span>{exam.questionTexts[id]!.slice(0, 600)}{exam.questionTexts[id]!.length > 600 ? '…' : ''}</span>}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          )
        })}
      </div>
    </section>
  )
}
