/** 想多学就接着加：把一个单元学细一点，或者在路线后面再加单元。点一样，或者自己说；加几次都行。 */
import type { ReactNode } from 'react'

import type { CourseView } from '../../model/course/types.js'
import { AnswerRow } from '../ui/answer.js'
import { Icon } from '../ui/icons.js'
import { TutorFace } from '../ui/tutor.js'
import { useStalled } from './parts.js'
import { askMore, openMore, useCourse } from './state.js'
import type { More as MoreState } from './state.js'
import { useCourseText } from './text.js'

/** 刚加上的是哪几节。导师要是把整条路线重排了，就谈不上哪几节是新的。 */
export function addedIn({ course, lessons }: CourseView, more: MoreState | null): ReadonlySet<string> {
  if (!more?.asked || !course.plan || course.plan.rev <= more.asked.rev) return new Set()
  const before = new Set(more.asked.ids)
  const fresh = lessons.filter(({ id }) => !before.has(id))
  return new Set((lessons.length - fresh.length) * 2 < before.size ? [] : fresh.map(({ id }) => id))
}

/** `unit` 是哪个单元；不写就是加在路线最后。 */
function Pick({ unit }: { readonly unit?: string }): ReactNode {
  const copy = useCourseText().more
  const { more, reply, busy } = useCourse()
  const stalled = useStalled()
  const at = unit ?? ''
  // 真发出去了才换成「正在加」：没成的话，写好的那句还在
  const asked = more?.at === at && more.asked?.sent === true && more.asked.rev === reply?.view?.course.plan?.rev
  if (asked && !stalled) return <p className="dt2-more-busy" role="status"><TutorFace size={30} mood="think" />{copy.busy}</p>
  const off = busy || reply?.tutorRunning === true
  const send = async (want: string): Promise<void> => { const text = want.replace(/[。.！!\s]+$/, ''); await askMore(at, unit === undefined ? copy.endAsk(text) : copy.unitAsk(unit, text)) }
  return (
    <>
      {asked && <p className="dt2-more-none" role="alert">{copy.none}</p>}
      <div className="dt2-more-ways">
        {(unit === undefined ? copy.endWays : copy.unitWays).map((way) => <button key={way} type="button" className="dt2-chip" data-dt2-more-way disabled={off} onClick={() => { void send(way) }}>{way}</button>)}
      </div>
      <AnswerRow placeholder={unit === undefined ? copy.endOwn : copy.unitOwn} send={copy.send} maxLength={300} disabled={off} onSend={send} />
    </>
  )
}

/** 单元右上角的「学细一点」。 */
export function MoreButton({ unit }: { readonly unit: string }): ReactNode {
  const copy = useCourseText().more
  const { more } = useCourse()
  const open = more?.at === unit
  return <button type="button" className="dt2-btn-link dt2-more-open" data-dt2-more={unit} aria-expanded={open} onClick={() => openMore(open ? null : unit)}><Icon name="plus" size={14} />{copy.unit}</button>
}
/** 点开以后，在这个单元的名字下面问一句。加好了就收起来。 */
export function MoreHere({ unit, added }: { readonly unit: string; readonly added: boolean }): ReactNode {
  const copy = useCourseText().more
  const { more } = useCourse()
  if (more?.at !== unit || added) return null
  return <div className="dt2-more" data-dt2-more-in={unit}><p>{copy.unitTitle}</p><Pick unit={unit} /></div>
}
/** 路线最后。 */
export function MoreAtEnd(): ReactNode {
  const copy = useCourseText().more
  return <section className="dt2-more dt2-more-end" data-dt2-more-in=""><h2>{copy.endTitle}</h2><p>{copy.endHint}</p><Pick /></section>
}
