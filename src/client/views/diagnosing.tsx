/**
 * 答题中的白板：一张出题卡，下面是进度和「不答了，看结果」，再往下是知识地图（由白板传入 `map`）。
 *
 * - 出题卡只有三种样子：等你回答、导师在看你的回答、导师在想下一题。选项和自己写的回答都直接在这里交，不用去对话里。
 * - 每个知识点的原话证据点地图上的节点看，这里不再另列一份。
 * - 回答存好了但没叫到导师时，提示 `copy.notPromptedNote`；导师几轮没动白板时，提示 `tutorSilentNotice`。
 */
import type { ReactNode } from 'react'
import { useState } from 'react'

import type { GoalView } from '../../model/derive.js'
import type { Probe } from '../../model/schema.js'
import { answerProbe, endDiagnosis, nudgeTutor } from '../data.js'
import { refreshGoal } from '../goal-store.js'
import { ApiError } from '../request.js'
import { fill, kindLabel, progressLabel, useText } from '../text.js'
import { AnswerRow, Choice } from '../ui/answer.js'
import { TutorFace } from '../ui/tutor.js'
import { Words } from '../ui/words.js'

/** 结束答题后，为什么路线可能迟迟不来：没叫到导师，或者之前已经在别处结束。 */
export type DraftIssue = 'not-prompted' | 'already-ended'

/** 选项里已经有「不确定」这一类时，就不再另给「这题我不会」。 */
const UNSURE = /不确定|说不准|不知道|不清楚|不会|not sure|don.?t know|no idea/i
/** 题目上限再大就不画小圆点了，只写数字。 */
const MAX_DOTS = 20

function Question({ sessionId, probe, onNotice }: {
  readonly sessionId: string
  readonly probe: Probe
  readonly onNotice: (notice: string | null) => void
}): ReactNode {
  const copy = useText()
  const [sending, setSending] = useState<number | 'text' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const { options = [] } = probe

  const answer = async (text: string, option?: number): Promise<void> => {
    setSending(option ?? 'text')
    setError(null)
    onNotice(null)
    try {
      const { prompted } = await answerProbe({ sessionId, probeId: probe.id, text, ...(option === undefined ? {} : { option }) })
      if (!prompted) onNotice(copy.notPromptedNote)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setSending(null)
    }
  }

  return (
    <section className="dt2-quiz" data-dt2-pending={probe.id}>
      <header className="dt2-quiz-head">
        <TutorFace size={32} />
        <span className="dt2-quiz-no">{fill(copy.questionNo, { n: probe.seq })}</span>
        <span className="dt2-badge">{kindLabel(copy, probe.kind)}</span>
      </header>
      <div className="dt2-quiz-q"><Words text={probe.question} /></div>
      {options.length > 0 ? (
        <div className="dt2-options">
          {options.map((option, i) => (
            <Choice key={`${probe.id}-${i}`} index={i} chosen={sending === i} disabled={sending !== null} data-dt2-board-option={i} onPick={() => { void answer(option, i) }}>
              <Words text={option} />
            </Choice>
          ))}
        </div>
      ) : (
        <AnswerRow symbols placeholder={copy.answerPlaceholder} send={copy.answerSend} maxLength={4000} disabled={sending !== null} onSend={(text) => answer(text)} />
      )}
      {!options.some((option) => UNSURE.test(option)) && <button type="button" className="dt2-btn dt2-btn-quiet dt2-quiz-skip" data-dt2-action="not-sure" disabled={sending !== null} onClick={() => { void answer(copy.notSure) }}>{copy.notSure}</button>}
      {error !== null && <p className="dt2-error" role="alert">{error}</p>}
    </section>
  )
}

export function Diagnosing({ sessionId, view, tutorRunning = true, map, onDraftIssue }: {
  readonly sessionId: string
  readonly view: GoalView
  readonly tutorRunning?: boolean
  readonly map: ReactNode
  /** 一结束这里就不显示了，所以说明交给白板去留。 */
  readonly onDraftIssue: (issue: DraftIssue) => void
}): ReactNode {
  const copy = useText()
  const [ending, setEnding] = useState(false)
  const [calling, setCalling] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const { pendingProbe, unjudgedProbe, probeCount, maxProbes } = view

  const end = async (): Promise<void> => {
    setEnding(true)
    setError(null)
    setNotice(null)
    try {
      // promptReason 是写给开发者看的英文，不给学习者看；该做什么已经写在提示里
      const { prompted } = await endDiagnosis(sessionId)
      if (!prompted) onDraftIssue('not-prompted')
    } catch (err: unknown) {
      if (err instanceof ApiError && err.code === 'phase-error') {
        // 已经在别处结束（另一个窗口，或上一次请求超时但其实成功了）：换成最新结果
        onDraftIssue('already-ended')
        await refreshGoal(sessionId)
      } else {
        setError(err instanceof Error ? err.message : String(err))
      }
    } finally {
      setEnding(false)
    }
  }

  const callAgain = async (): Promise<void> => {
    setCalling(true)
    setError(null)
    setNotice(null)
    try {
      const { prompted } = await nudgeTutor(sessionId)
      if (!prompted) setNotice(copy.notPromptedNote)
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setCalling(false)
    }
  }

  const again = !tutorRunning && <button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" data-dt2-action="call-again" disabled={calling} onClick={() => { void callAgain() }}>{copy.callAgain}</button>
  const waiting = tutorRunning ? (probeCount === 0 ? copy.thinkingFirst : copy.thinkingNext) : copy.tutorStopped
  return (
    <>
      {view.tutorSilent === true && <div className="dt2-banner dt2-banner-warn" role="status" data-dt2-tutor-silent="">{copy.tutorSilentNotice}</div>}
      <div data-dt2-phase={view.phase}>
        {pendingProbe !== null ? <Question key={pendingProbe.id} sessionId={sessionId} probe={pendingProbe} onNotice={setNotice} /> : unjudgedProbe !== null ? (
          <section className="dt2-quiz dt2-quiz-wait" data-dt2-unjudged={unjudgedProbe.id}>
            <header className="dt2-quiz-head"><TutorFace mood={tutorRunning ? 'think' : 'calm'} size={32} /><p className="dt2-quiz-say" role="status">{tutorRunning ? copy.unjudgedBanner : copy.tutorStopped}</p></header>
            <div className="dt2-quiz-q"><Words text={unjudgedProbe.question} /></div>
            <p className="dt2-quote dt2-quiz-mine">{unjudgedProbe.answer?.text}</p>
            {unjudgedProbe.answer?.truncated && <p className="dt2-muted">{copy.answerTruncated}</p>}
            {again}
          </section>
        ) : (
          <section className="dt2-quiz dt2-quiz-wait" data-dt2-waiting={tutorRunning ? 'thinking' : 'stopped'}>
            <header className="dt2-quiz-head"><TutorFace mood={tutorRunning ? 'think' : 'calm'} size={40} /><p className="dt2-quiz-say" role="status">{waiting}</p></header>
            {again}
          </section>
        )}
        <div className="dt2-quiz-under">
          {probeCount > 0 && maxProbes <= MAX_DOTS && (
            <span className="dt2-dots" aria-hidden="true">
              {Array.from({ length: maxProbes }, (_, i) => <i key={i} data-on={i >= probeCount ? undefined : pendingProbe !== null && i === probeCount - 1 ? 'now' : ''} />)}
            </span>
          )}
          {probeCount > 0 && <span data-dt2-progress="">{progressLabel(copy, probeCount, maxProbes)}</span>}
          {view.phase === 'diagnosing' && (
            <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-action="end-diagnosis" disabled={ending} onClick={() => { void end() }}>{ending ? copy.endingDiagnosis : copy.endDiagnosis}</button>
          )}
        </div>
      </div>
      {error !== null && <p className="dt2-error" role="alert">{error}</p>}
      {notice !== null && <p className="dt2-banner" role="status" data-dt2-not-prompted="">{notice}</p>}
      {map}
    </>
  )
}
