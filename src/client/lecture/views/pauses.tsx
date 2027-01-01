/** 下课时的小清单：这节课在哪几处停下来过。点一处就翻回白板上那个位置；要不要导师再考，由学习者自己定。 */
import type { ReactNode } from 'react'
import { useState } from 'react'

import { toCheck } from '../../../model/course/types.js'
import type { PauseView } from '../../../model/course/types.js'
import type { Pause, PauseKind } from '../../../model/lecture/pauses.js'
import { Icon } from '../../ui/icons.js'
import type { IconName } from '../../ui/icons.js'
import { Line } from '../../ui/words.js'
import { useText } from '../text.js'

export const PAUSE_ICONS: Record<PauseKind, IconName> = { guess: 'edit', pick: 'close', wrote: 'write', circle: 'circle', ask: 'hand', told: 'chat', left: 'plus' }
/** 这一处叫什么。图的名字和圈住的东西照板书排；学习者自己打的字原样摆出来，里面的记号不当格式。 */
export const pauseName = ({ what }: Pause): ReactNode => <Line text={what} />
/** 副标题直接摆原因的几种：差在哪、其实是怎样。 */
export const saysWhy = ({ kind, said }: Pause): boolean => (kind === 'wrote' && said !== '') || kind === 'guess' || kind === 'pick' || kind === 'told' || kind === 'left'
/** 一次先摆这么多，再多点开看。 */
const SHOWN = 4

/** 一门课里才能再考。考没考过、有没有没答完的，由课程那边给。 */
export interface CheckSide {
  readonly results: Readonly<Record<string, PauseView['result']>>
  /** 出好了、还没答完的那一份剩几题。 */
  readonly left: number
  readonly busy: boolean
  readonly failed: boolean
  readonly declined: boolean
  readonly onCheck: () => void
  readonly onDecline: () => void
}

function CheckRow({ pauses, side }: { readonly pauses: readonly PauseView[]; readonly side: CheckSide }): ReactNode {
  const copy = useText()
  const { left, busy, declined, onCheck, onDecline } = side
  const clear = pauses.every(({ result }) => result === 'right')
  const again = pauses.some(({ result }) => result !== undefined)
  if (declined && left === 0) return <p className="dt2-wb-muted">{copy.checkNoted}<button type="button" className="dt2-btn-link" data-dt2-wb-act="check-pauses" disabled={busy} onClick={onCheck}>{copy.check(toCheck(pauses).length)}</button></p>
  return (
    <>
      <div className="dt2-row">
        <button type="button" className="dt2-btn" data-dt2-wb-act="check-pauses" disabled={busy} onClick={onCheck}>{left > 0 ? copy.checkGoOn(left) : clear ? copy.checkAgain : copy.check(toCheck(pauses).length)}</button>
        {left === 0 && !again && <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-wb-act="check-no" onClick={onDecline}>{copy.checkNo}</button>}
      </div>
      <p className="dt2-wb-muted">{side.failed ? copy.failed : clear ? copy.checkClear : copy.checkHint}</p>
    </>
  )
}

export function Pauses({ pauses, check, sample = false, onLook }: { readonly pauses: readonly Pause[]; readonly check?: CheckSide | undefined; readonly sample?: boolean; readonly onLook: (pause: Pause) => void }): ReactNode {
  const copy = useText()
  const [all, setAll] = useState(false)
  const list = pauses.map((pause): PauseView => ({ ...pause, result: check?.results[pause.id] }))
  const shown = all || list.length <= SHOWN + 1 ? list : list.slice(0, SHOWN)
  return (
    <div className="dt2-wb-pauses" data-dt2-wb-pauses={list.length}>
      <h4>{copy.pausesHere}</h4>
      <ul>
        {shown.map((pause) => {
          const { id, kind, said, during, answer, result } = pause
          return (
            <li key={id}>
              <button type="button" data-kind={kind} data-dt2-wb-pause={id} title={copy.pauseLook} onClick={() => onLook(pause)}>
                <span className="dt2-wb-pause-dot" title={copy.pauseKinds[kind]}><Icon name={PAUSE_ICONS[kind]} size={16} /></span>
                <span><b>{pauseName(pause)}</b><small><Line text={saysWhy(pause) ? said : kind === 'circle' && said ? copy.pauseAsked(said) : during ? copy.pauseDuring(during) : copy.pauseTaught(answer?.title ?? '')} /></small></span>
                {result ? <em data-result={result}>{copy.pauseStates[result]}</em> : <Icon name="forward" size={16} />}
              </button>
            </li>
          )
        })}
      </ul>
      {shown.length < list.length && <button type="button" className="dt2-btn-link" onClick={() => setAll(true)}>{copy.pauseMore(list.length - shown.length)}</button>}
      {check ? <CheckRow pauses={list} side={check} /> : sample && <p className="dt2-wb-muted">{copy.checkSample}</p>}
    </div>
  )
}
