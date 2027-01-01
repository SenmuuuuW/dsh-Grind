/**
 * 主页最底部的「深度学习设计（可选）」独立面板。
 * 默认收起；收起时不请求、不调用模型、不联网、不花钱。界面按当前阶段只突出下一步，
 * 已完成的资料/体检/补查记录收进可展开区域；确认后的课程路线放在最上面。
 */
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'

import { materialChoiceRequired, materialReadingProgress } from '../../model/advanced-reading.js'
import type { CourseKind } from '../../model/course/types.js'
import { editDraft, openTopic } from '../study/state.js'
import { BlueprintSection } from './blueprint-panel.js'
import { ExamSection } from './exam-panel.js'
import { ConfirmCards, CreateForm, DesignBar } from './chrome.js'
import { ADVANCED_STYLES } from './css.js'
import { IntakeSection, IntakeSummary } from './intake.js'
import { KIND_LABEL, PROGRESS_STEPS, needsPointLevelUpgrade } from './labels.js'
import { AuditSection, MaterialsSection, ResearchSection } from './materials.js'
import { RouteSection } from './route.js'
import { useAdvancedPanel } from './use-advanced.js'

/** 耗时任务计时条：显示已用时间与动态进度（不确定总时长时用流动条）。 */
function BusyTimer({ label, canCancel, onCancel }: { readonly label: string; readonly canCancel: boolean; readonly onCancel: () => void }): ReactNode {
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setSeconds((value) => value + 1), 1000)
    return () => clearInterval(timer)
  }, [])
  return (
    <div className="dt2-adv-busy" role="status">
      <div className="dt2-adv-row">
        <span className="dt2-adv-grow">{label} · 已用时 {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</span>
        {canCancel && <button type="button" className="dt2-adv-btn dt2-adv-btn-small" onClick={onCancel}>取消当前操作</button>}
      </div>
      <div className="dt2-adv-progress" aria-hidden="true"><i /></div>
    </div>
  )
}

export function AdvancedPanel({ seedTopic, seedKind }: { readonly seedTopic: string; readonly seedKind: CourseKind }): ReactNode {
  const adv = useAdvancedPanel(seedTopic, seedKind)
  const { open, toggleOpen, busyLabel, error, notice, design, creating, loaded, stage } = adv
  const [expanded, setExpanded] = useState<string | null>(null)
  const startBound = (): void => {
    if (!design || design.linkedSessionId === undefined) return
    const bound = adv.topics.find((topic) => topic.sessionId === design.linkedSessionId)
    if (bound?.mode === 'course') openTopic(design.linkedSessionId, 'next')
    else openTopic(design.linkedSessionId)
  }
  const nextCard = design === null ? null : (() => {
    if (design.stage === 'materials') return (
      <section className="dt2-adv-section dt2-adv-next">
        <h3>{design.materials.length === 0 ? '下一步：直接联网补查，或上传资料' : '下一步：资料体检'}</h3>
        <p className="dt2-adv-muted">{design.materials.length === 0 ? '没有资料也能先看搜索计划；确认后才联网。' : '检查资料可读性、覆盖与缺口；会先确认模型调用。'}</p>
        <div className="dt2-adv-row">
          {design.materials.length === 0
            ? <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={adv.busy !== null} onClick={adv.startDirectResearch}>生成联网补查计划…</button>
            : <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={adv.busy !== null || materialChoiceRequired(design)} onClick={() => adv.setConfirmAction('audit')}>开始资料体检…</button>}
          <button type="button" className="dt2-adv-btn dt2-adv-btn-small" onClick={() => setExpanded('materials')}>打开资料区（上传 / 查看）</button>
        </div>
      </section>
    )
    if (design.stage === 'gaps' || design.stage === 'research') {
      if (design.research.some((record) => record.status === 'pending' && !record.approved)) return (
        <section className="dt2-adv-section dt2-adv-next"><h3>下一步：确认搜索计划</h3><p className="dt2-adv-muted">打开资料/体检/补查目录，在“联网补查”卡片里点「同意并补查」或取消；确认前不会联网。</p><button type="button" className="dt2-adv-btn dt2-adv-btn-primary" onClick={() => setExpanded('materials')}>打开体检 / 补查区</button></section>
      )
      if (design.audit === undefined) return (
        <section className="dt2-adv-section dt2-adv-next"><h3>下一步：直接联网补查</h3><p className="dt2-adv-muted">先看计划，确认后才联网。</p><button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={adv.busy !== null} onClick={adv.startDirectResearch}>生成联网补查计划…</button></section>
      )
      return <section className="dt2-adv-section dt2-adv-next"><h3>下一步：处理资料缺口</h3><p className="dt2-adv-muted">打开资料/体检/补查目录，在缺口卡片里选：补充资料 / 授权联网补查 / 按现有资料继续。</p><button type="button" className="dt2-adv-btn dt2-adv-btn-primary" onClick={() => setExpanded('materials')}>打开体检 / 补查区</button></section>
    }
    if (design.stage === 'intake') {
      const ready = adv.intake.foundation.trim() !== '' && adv.intake.goal.trim() !== '' && adv.intake.timeAvailable.trim() !== ''
      return (
        <section className="dt2-adv-section dt2-adv-next"><h3>下一步：填写学习目标并生成蓝图</h3><p className="dt2-adv-muted">填好下面需要的基础、目标和可用时间后点生成；会先确认模型调用与费用。</p>
          {ready
            ? <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={adv.busy !== null} onClick={() => adv.setConfirmAction('blueprint')}>生成知识蓝图…</button>
            : <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" onClick={() => setExpanded('intake')}>填写学习目标（点击展开表单）</button>}
        </section>
      )
    }
    if (design.stage === 'blueprint' || design.stage === 'confirmed') {
      const pointNodes = design.blueprint?.nodes.filter((node) => node.kind === 'point') ?? []
      if (design.blueprint !== undefined && needsPointLevelUpgrade(design.blueprint)) {
        return (
          <section className="dt2-adv-section dt2-adv-next"><h3>下一步：把旧蓝图升级成知识点级</h3>
            <p className="dt2-adv-muted">当前蓝图只到模块/课，没有每个知识点的独立权重。请重新生成知识点级蓝图，再确认新路线后才能生成正式课程。</p>
            <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={adv.busy !== null} onClick={() => adv.setConfirmAction('blueprint')}>重新生成知识点级蓝图…</button>
          </section>
        )
      }
      if (design.stage === 'confirmed' && design.route !== undefined && design.routeStale !== true) {
        const points = pointNodes
        const done = points.filter((node) => adv.progress[node.id] === 'done').length
        const learning = points.filter((node) => adv.progress[node.id] === 'learning').length
        if (design.enhancedCourse !== undefined) {
          return (
            <section className="dt2-adv-section dt2-adv-next"><h3>{done === 0 && learning === 0 ? '下一步：开始学习' : '下一步：继续学习'}</h3>
              <p className="dt2-adv-muted">正式课程已按知识点路线生成：共 {points.length} 个知识点，已学完 {done} 个{learning > 0 ? `，学习中 ${learning} 个` : ''}。进入原课程/白板上课，进度会自动同步回导图。</p>
              <div className="dt2-adv-row">
                <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={adv.busy !== null} onClick={() => openTopic(design.enhancedCourse!.sessionId, 'next')}>{done === 0 && learning === 0 ? '开始学习' : '继续学习'}</button>
                <button type="button" className="dt2-adv-btn dt2-adv-btn-small" disabled={adv.busy !== null} onClick={() => { void adv.refreshProgress() }}>刷新进度</button>
              </div>
            </section>
          )
        }
        return (
          <section className="dt2-adv-section dt2-adv-next"><h3>下一步：生成正式课程并开始学习</h3>
            <p className="dt2-adv-muted">会用已确认的知识点路线新建一门正式课程（每个知识点对应一节课），并打开原课程/白板开始上课；之后学习进度会自动显示在思维导图上。</p>
            <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={adv.busy !== null} onClick={adv.startEnhancedCourse}>生成正式课程并开始学习</button>
          </section>
        )
      }
      return (
        <section className="dt2-adv-section dt2-adv-next"><h3>{design.routeStale === true ? '下一步：按新权重重排路线' : '下一步：确认权重，生成课程路线'}</h3>
          <p className="dt2-adv-muted">确认后才会按先修与权重生成路线；这一步不调用模型、不联网。</p>
          <div className="dt2-adv-row">
            <button type="button" className="dt2-adv-btn dt2-adv-btn-primary" disabled={adv.busy !== null || adv.pendingGaps.length > 0} onClick={() => adv.setConfirmAction('route')}>{design.routeStale === true ? '按当前权重重排路线…' : '确认权重，生成课程路线…'}</button>
            <button type="button" className="dt2-adv-btn dt2-adv-btn-quiet" disabled={adv.busy !== null} onClick={() => adv.setConfirmAction('blueprint')}>让 AI 重新生成（保留手改）…</button>
            <button type="button" className="dt2-adv-btn dt2-adv-btn-small" onClick={() => setExpanded('blueprint')}>查看 / 编辑蓝图</button>
          </div>
        </section>
      )
    }
    return null
  })()
  const nextKey = design === null ? null
    : (design.stage === 'materials' || design.stage === 'gaps' || design.stage === 'research') ? 'materials'
      : design.stage === 'intake' ? 'intake'
        : (design.stage === 'confirmed' && design.route !== undefined && design.routeStale !== true) ? 'route' : 'blueprint'
  const toc = design === null ? [] : [
    { key: 'materials', label: '资料、体检与联网补查', hint: `${design.materials.length} 份资料${design.audit !== undefined ? ' · 已体检' : ''}${design.research.some((r) => r.status === 'done') ? ' · 有联网结果' : ''}` },
    { key: 'intake', label: '学习目标', hint: design.intake !== undefined ? '已填写' : '未填写' },
    { key: 'blueprint', label: '知识蓝图与权重', hint: design.blueprint !== undefined ? `${design.blueprint.nodes.length} 个节点 · ${design.blueprint.status === 'confirmed' ? '已确认' : '草稿/需确认'}` : '未生成' },
    ...(design.route !== undefined ? [{ key: 'route', label: '课程路线与进度', hint: `${design.route.reduce((sum, module) => sum + module.lessons.length, 0)} 节 · 已学完 ${design.blueprint?.nodes.filter((node) => node.kind === 'point' && adv.progress[node.id] === 'done').length ?? 0} / ${design.blueprint?.nodes.filter((node) => node.kind === 'point').length ?? 0} 个知识点` }] : []),
  ]
  return (
    <section className="dt2-adv-panel" data-adv-root="panel" data-open={open}>
      <button type="button" className="dt2-adv-head" aria-expanded={open} onClick={toggleOpen}>
        <span>
          <b>深度学习设计（可选）</b>
          <small>用资料或联网结果生成知识架构与权重蓝图；确认权重后才生成课程路线。不点不触发，不额外花费。</small>
        </span>
        <span className="dt2-adv-head-chev">{open ? '收起 ▴' : '展开 ▾'}</span>
      </button>
      {open && (
        <>
          <style>{ADVANCED_STYLES}</style>
          <div className="dt2-adv-body">
            {busyLabel !== null && <BusyTimer key={adv.busy ?? 'busy'} label={busyLabel} canCancel={adv.canCancel} onCancel={adv.cancelRunning} />}
            {design?.materialReading && (adv.busy === 'audit' || adv.busy === 'blueprint') && (() => {
              const progress = materialReadingProgress(design.materialReading)
              return <div className="dt2-adv-note" role="status">全量阅读：已读 {progress.doneChunks}/{progress.chunks} 块，失败 {progress.failedChunks} 块；资料汇总 {progress.doneSummaries}/{progress.summaries} 份。</div>
            })()}
            {error !== null && <div className="dt2-adv-err" role="alert">{error}</div>}
            {notice !== null && <div className="dt2-adv-note" role="status">{notice}</div>}
            {(design?.enhancedCourse?.warnings ?? []).map((warning) => <div key={warning} className="dt2-adv-warn" role="status">{warning}</div>)}
            <DesignBar adv={adv} />
            <CreateForm adv={adv} />
            {design !== null && (
              <>
                <div className="dt2-adv-row" style={{ gap: 6 }}>
                  <span className="dt2-adv-chip">{KIND_LABEL[design.kind]}</span>
                  <span className="dt2-adv-chip">主题：{design.topic}</span>
                  {design.route !== undefined && <span className="dt2-adv-chip">已生成路线 · {design.route.reduce((sum, module) => sum + module.lessons.length, 0)} 节</span>}
                </div>
                <div className="dt2-adv-steps" aria-label="增强设计进度">
                  {PROGRESS_STEPS.map((item, index) => (
                    <span key={item.key} className={index === stage ? 'dt2-adv-step dt2-adv-step-on' : index < stage ? 'dt2-adv-step dt2-adv-step-done' : 'dt2-adv-step'}>{index + 1} {item.label}</span>
                  ))}
                </div>
                {nextCard}
                <ConfirmCards adv={adv} />
                <nav className="dt2-adv-toc" aria-label="深度学习设计目录">
                  {toc.map((item) => (
                    <button
                      key={item.key} type="button"
                      className={nextKey === item.key ? 'dt2-adv-toc-btn dt2-adv-toc-next' : 'dt2-adv-toc-btn'}
                      aria-expanded={expanded === item.key}
                      onClick={() => setExpanded(expanded === item.key ? null : item.key)}
                    >
                      <span><b>{item.label}</b><small>{item.hint}</small></span>
                      <span className="dt2-adv-muted">{expanded === item.key ? '收起 ▴' : '展开 ▾'}</span>
                    </button>
                  ))}
                </nav>
                {expanded === 'materials' && (
                  <>
                    <MaterialsSection adv={adv} />
                    {design.audit !== undefined && <AuditSection adv={adv} />}
                    {design.research.length > 0 && <ResearchSection adv={adv} />}
                  </>
                )}
                {expanded === 'intake' && (design.stage === 'intake' ? <IntakeSection adv={adv} /> : <IntakeSummary adv={adv} />)}
                {expanded === 'blueprint' && (design.blueprint !== undefined || design.exam !== undefined) && (
                  <div className="dt2-adv-compare">
                    {design.blueprint !== undefined && <BlueprintSection adv={adv} />}
                    <ExamSection adv={adv} />
                  </div>
                )}
                {expanded === 'route' && design.route !== undefined && <RouteSection adv={adv} />}
              </>
            )}
            {design === null && !creating && (
              <p className="dt2-adv-muted">{loaded ? '还没有学习设计。点“＋ 新建设计”开始；这一步不调用模型、不花钱。' : ''}</p>
            )}
          </div>
        </>
      )}
    </section>
  )
}
