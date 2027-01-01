/**
 * 复习考试的白板：只展示服务端算好的 `GoalView`，并持有地图和路线共用的选中状态（`useMapLink`）。
 *
 * - 最上面一行是走到哪一步了（`Steps`）；主题名和换学法在顶栏（`../study/bar.tsx`），右侧栏没有顶栏，标题留在这里。
 * - 未开始时显示 `IntakeForm`；读取报错且无缓存视图时显示错误与重试按钮，不误弹开始表单。
 * - 答题中：`Diagnosing`，出题卡在上，知识地图在下。
 * - 答完后（或已经有路线时）：`DiagnosisResult` 依次显示结果摘要、学习路线和知识地图（`OutlineSection`），
 *   最后是按状态分组的可展开卡片。结束时没能自动叫到导师，就在路线区请学习者到对话里发一句话；
 *   导师跑起来以后收掉这句。
 */
import type { ReactNode } from 'react'
import { useEffect, useState } from 'react'

import type { GoalView } from '../../model/derive.js'
import { refreshGoal, useGoalState } from '../goal-store.js'
import { continueAs } from '../study/state.js'
import { useText } from '../text.js'
import { Icon } from '../ui/icons.js'
import type { DraftIssue } from './diagnosing.js'
import { SymbolTopic } from '../ui/symbol-pad.js'
import { Diagnosing } from './diagnosing.js'
import { DiagnosisResult } from './diagnosis-result.js'
import { IntakeForm } from './intake.js'
import { useMapLink } from './map-link.js'
import { MapSection } from './map-section.js'
import type { Modules } from './outline-ops.js'
import { OutlineSection } from './outline.js'
import { Steps } from './steps.js'
import { Line } from '../ui/words.js'

export interface BoardViewProps {
  readonly sessionId?: string | undefined
  readonly variant: 'embedded' | 'mirror'
  readonly onOpenMirror?: () => void
  readonly onOpenEmbedded?: () => void
}

/** 已开始学习的白板主体（导出给测试直接渲染）。 */
export function GoalBoard({ sessionId, view, tutorRunning = true }: {
  readonly sessionId: string
  readonly view: GoalView
  readonly tutorRunning?: boolean
}): ReactNode {
  const copy = useText()
  const link = useMapLink()
  /** 只存原因，文案在渲染时取，切换语言才会跟着变。 */
  const [draftIssue, setDraftIssue] = useState<DraftIssue | null>(null)
  // 导师跑起来了，「没能通知导师」就过时了
  useEffect(() => {
    if (tutorRunning) setDraftIssue((issue) => (issue === 'not-prompted' ? null : issue))
  }, [tutorRunning])

  const activeConcepts = view.concepts.filter((c) => !c.archived)
  const labelById = new Map(activeConcepts.map((c) => [c.id, c.label]))
  const renderMap = (modules: Modules | null): ReactNode => <MapSection view={view} modules={modules} link={link} />

  // 起草后导师再改地图，覆盖判断可能变回未完成；有大纲时仍按诊断结束显示，待回答 / 待判定提示也不再出现
  if (!view.diagnosisComplete && view.blueprint === null) {
    return (
      <SymbolTopic.Provider value={view.goal.text}><Diagnosing
        sessionId={sessionId}
        view={view}
        tutorRunning={tutorRunning}
        map={renderMap(null)}
        onDraftIssue={setDraftIssue}
      /></SymbolTopic.Provider>
    )
  }

  const draftNotice = draftIssue === null
    ? null
    : draftIssue === 'not-prompted' ? copy.draftNotPrompted : copy.diagnosisAlreadyEnded
  const outline = (
    <OutlineSection
      sessionId={sessionId}
      view={view}
      link={link}
      renderMap={renderMap}
      tutorRunning={tutorRunning}
      draftNotice={draftNotice}
    />
  )
  return <DiagnosisResult view={view} concepts={activeConcepts} labelById={labelById} outline={outline} onTeach={() => { void continueAs(sessionId, 'teach') }} />
}

export function BoardView(props: BoardViewProps): ReactNode {
  const { sessionId, variant, onOpenMirror, onOpenEmbedded } = props
  const copy = useText()
  const state = useGoalState(sessionId)

  if (sessionId === undefined || sessionId.length === 0) {
    return (
      <div className="dt2-board" data-dt2-board={variant}>
        <p className="dt2-empty">{copy.noSession}</p>
      </div>
    )
  }

  const { view, error, loading } = state
  const open = variant === 'embedded' ? onOpenMirror : onOpenEmbedded
  const openLabel = variant === 'embedded' ? copy.openMirror : copy.openEmbedded
  return (
    <div className="dt2-board" data-dt2-board={variant} data-dt2-session={sessionId}>
      <div className="dt2-page">
        {variant === 'mirror' && view && <h1 className="dt2-title"><Line text={view.goal.text} /></h1>}
        {view && (
          <div className="dt2-top">
            <Steps phase={view.phase} />
            {open && <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-action={variant === 'embedded' ? 'open-mirror' : 'open-embedded'} aria-label={openLabel} title={openLabel} onClick={open}><Icon name="split" /></button>}
          </div>
        )}
        {error !== null && view !== null && <p className="dt2-error" role="alert">{error}</p>}
        {view !== null ? (
          // 换会话时丢掉上一个会话的提示和没保存的改动
          <GoalBoard key={sessionId} sessionId={sessionId} view={view} tutorRunning={state.tutorRunning} />
        ) : loading ? (
          <p className="dt2-empty" role="status">{copy.loading}</p>
        ) : error !== null ? (
          <section className="dt2-empty" data-dt2-load-error="">
            <p className="dt2-error" role="alert">{error}</p>
            <button type="button" className="dt2-btn" data-dt2-action="retry-load" onClick={() => { void refreshGoal(sessionId) }}>{copy.retry}</button>
          </section>
        ) : <IntakeForm sessionId={sessionId} />}
      </div>
    </div>
  )
}
