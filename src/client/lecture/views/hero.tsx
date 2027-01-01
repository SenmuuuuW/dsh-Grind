/** 讲完时的收尾卡。 */
import type { ReactNode } from 'react'

import { Icon } from '../../ui/icons.js'
import { TutorReaction } from '../../ui/tutor.js'
import type { Group } from '../fold.js'
import type { Jots } from '../jot/state.js'
import { NotesButton, ShareButton } from '../share.js'
import type { Pause } from '../../../model/lecture/pauses.js'
import { sheetOf } from '../../../model/lecture/sheet.js'
import type { Segment } from '../../../model/lecture/types.js'
import { useText } from '../text.js'
import { Pauses } from './pauses.js'
import type { CheckSide } from './pauses.js'
import { RetellOffer } from './retell.js'
import type { RetellSide } from './retell-state.js'
import { LessonNote } from './sheet.js'
import { Line } from '../../ui/words.js'

const INKS = ['accent', 'coral', 'amber', 'teal']
/** 一圈马克笔短线，讲完时划一次。 */
function Burst(): ReactNode {
  return (
    <svg className="dt2-wb-burst" viewBox="-100 -100 200 200" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 2 + 0.2
        const [from, to] = [54, i % 2 ? 80 : 94]
        return <path key={i} pathLength={1} style={{ stroke: `var(--dt2-${INKS[i % INKS.length]})` }} d={`M${(Math.cos(angle) * from).toFixed(1)} ${(Math.sin(angle) * from).toFixed(1)}L${(Math.cos(angle) * to).toFixed(1)} ${(Math.sin(angle) * to).toFixed(1)}`} />
      })}
    </svg>
  )
}

/** 只说讲了几段、回答了几题，不评价学得怎么样。 */
export interface EndProps {
  readonly onReview?: (() => void) | undefined
  readonly onHome?: (() => void) | undefined
  /** 从头再听一遍。 */
  readonly onReplay?: (() => void) | undefined
  /** 一门课里的一节，讲完有自己的说法和去处。 */
  readonly end?: { readonly title: string; readonly facts: (parts: number, answers: number) => string; readonly main: string; readonly home: string; /** 课后笔记收没收进小抄。回看以前那一遍时，小抄里已经是新的了。 */ readonly kept?: boolean } | undefined
  /** 试听课的结尾：只有一个按钮，去说自己的主题，或者回去等导师备课。 */
  readonly sample?: 'home' | 'study' | undefined
  /** 能存成文件的那一堂课。 */
  readonly share?: { readonly lessonKey: string; readonly title: string } | undefined
  /** 存下来的文件里：只说讲完了，再听一遍。 */
  readonly shared?: boolean
  /** 学习者存下来的笔记里：只留课后笔记。 */
  readonly saved?: boolean
  /** 这节课停下来的地方，还有要不要再考。 */
  readonly pauses?: readonly Pause[] | undefined
  readonly check?: CheckSide | undefined
  /** 换学习者来讲一遍。没有导师在的地方不给。 */
  readonly retell?: RetellSide | undefined
  /** 学习者选的学法是自己讲一遍：讲完最先请他来讲。 */
  readonly tell?: boolean | undefined
  /** 排课时说好这一节要学的几点。 */
  readonly points?: readonly string[] | undefined
}
export function EndCard({ groups, onReview, onHome, onReplay, end, sample, share, shared = false, saved = false, pauses = [], check, retell, tell = false, points, segments, onLook, jots }: EndProps & { /** 学习者在板上写过的。 */ readonly jots?: Jots | undefined; readonly groups: readonly Group[]; readonly segments: readonly Segment[]; readonly onLook: (pause: Pause) => void }): ReactNode {
  const copy = useText()
  const paused = pauses.length > 0 && <Pauses pauses={pauses} check={check} sample={sample !== undefined} onLook={onLook} />
  if (sample) {
    return (
      <section className="dt2-wb-end" data-dt2-wb-end="sample">
        <Burst />
        <TutorReaction kind="bye" />
        <h3>{copy.sampleDone}</h3>
        <p className="dt2-wb-muted">{copy.sampleFacts}</p>
        {paused}
        <div className="dt2-row"><button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" data-dt2-wb-act="sample-done" onClick={onHome}>{sample === 'home' ? copy.sampleHome : copy.sampleBack}</button></div>
      </section>
    )
  }
  const parts = new Set(groups.filter(({ kind }) => kind === 'lesson').map(({ segmentId }) => segmentId)).size
  const sheet = sheetOf([...new Set(segments)], points)
  if (saved) return sheet ? <LessonNote sheet={sheet} inCourse={false} /> : null
  const answers = groups.flatMap(({ items }) => items).filter((item) => item.kind === 'ask' && typeof item.reply === 'string').length
  return (
    <section className="dt2-wb-end" data-dt2-wb-end="">
      <Burst />
      <TutorReaction kind="bye" />
      <h3><Line text={end?.title ?? copy.done} /></h3>
      <p className="dt2-wb-muted">{shared ? copy.sharedFacts(parts) : (end?.facts ?? copy.doneFacts)(parts, answers)}</p>
      {tell && retell && <RetellOffer side={retell} main={retell.last === undefined} />}
      <div className="dt2-row">
        {onReview && <button type="button" className={tell && retell && !retell.last ? 'dt2-btn dt2-btn-lg' : 'dt2-btn dt2-btn-accent dt2-btn-lg'} data-dt2-wb-act="review" onClick={onReview}><Line text={end?.main ?? copy.toReview} /></button>}
        {onReplay && <button type="button" className="dt2-btn dt2-btn-lg" data-dt2-wb-act="replay" onClick={onReplay}><Icon name="refresh" size={16} />{copy.replay}</button>}
        {onHome && <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-lg" onClick={onHome}>{end?.home ?? copy.toHome}</button>}
      </div>
      {sheet && <LessonNote sheet={sheet} inCourse={end !== undefined && end.kept !== false} />}
      {!tell && retell && <RetellOffer side={retell} />}
      {paused}
      {share && <div className="dt2-row">{jots && jots.list.length > 0 && <NotesButton {...share} points={points} ready={jots.flush} />}<ShareButton {...share} /></div>}
    </section>
  )
}
