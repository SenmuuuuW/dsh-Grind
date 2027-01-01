/** 听过的课可以从头重讲：说一句想怎么听，以前那一遍留着，随时能回看。改进了讲法以后，以前的课也从这里换成新的讲法。 */
import type { ReactNode } from 'react'
import { useState } from 'react'

import { isAgain } from '../../model/course/types.js'
import type { CourseView, LessonView } from '../../model/course/types.js'
import { WANT_MAX } from '../../model/lecture/types.js'
import type { Locale } from '../../model/lecture/types.js'
import { ROUTE_RULES } from '../../model/rules.js'
import { useLocale } from '../text.js'
import { AnswerRow } from '../ui/answer.js'
import { Icon } from '../ui/icons.js'
import { askPlan, keepLesson, keepPlan, openLesson, renewRest, teachAgain, useCourse } from './state.js'
import { useCourseText } from './text.js'

export const dayText = (day: string, locale: Locale): string => new Date(`${day}T00:00`).toLocaleDateString(locale === 'zh' ? 'zh-CN' : 'en', { month: 'long', day: 'numeric' })

/** 听过一点就能从头重讲。 */
const canAgain = ({ kind, at, taught, again }: LessonView): boolean => kind === 'lesson' && (at !== undefined || taught || again !== undefined)

function Panel({ lesson, onClose }: { readonly lesson: LessonView; readonly onClose: () => void }): ReactNode {
  const copy = useCourseText().again
  const { busy, reply } = useCourse()
  const [missed, setMissed] = useState(false)
  const working = reply?.tutorRunning === true
  const off = busy || working
  const go = async (start: Promise<boolean>): Promise<void> => { setMissed(false); if (!(await start)) setMissed(true) }
  const send = (want?: string): Promise<void> => go(teachAgain(lesson, want))
  return (
    <div className="dt2-again" data-dt2-again-in={lesson.id}>
      <p><b>{copy.title}</b><button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={copy.close} title={copy.close} onClick={onClose}><Icon name="close" size={14} /></button></p>
      <p className="dt2-muted">{lesson.dated && copy.dated}{copy.hint}</p>
      <div className="dt2-more-ways">
        <button type="button" className="dt2-btn dt2-btn-accent" data-dt2-again-way="" disabled={off} onClick={() => { void send() }}>{lesson.dated ? copy.plainNew : copy.plain}</button>
        {copy.ways.map((way) => <button key={way} type="button" className="dt2-chip" data-dt2-again-way={way} disabled={off} onClick={() => { void send(way) }}>{way}</button>)}
      </div>
      {lesson.half?.rest && <button type="button" className="dt2-btn-link" data-dt2-again-rest="" disabled={off} onClick={() => { void go(renewRest(lesson)) }}>{copy.rest(lesson.half.part)}</button>}
      <AnswerRow placeholder={copy.own} send={copy.send} maxLength={WANT_MAX} disabled={off} onSend={(text) => send(text)} />
      {working && <p className="dt2-muted" role="status">{copy.busy}</p>}
      {missed && !working && <p className="dt2-error" role="alert">{copy.none}</p>}
    </div>
  )
}

/** 一节课最下面：重讲，和以前那几遍。`row` 是这一节别的按钮。 */
export function Again({ lesson, children }: { readonly lesson: LessonView; readonly children: ReactNode }): ReactNode {
  const copy = useCourseText().again
  const locale = useLocale()
  const { busy } = useCourse()
  const [open, setOpen] = useState(false)
  return (
    <>
      <div className="dt2-row">
        {children}
        {canAgain(lesson) && <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-again={lesson.id} aria-expanded={open} onClick={() => setOpen(!open)}><Icon name="refresh" size={16} />{isAgain(lesson) ? copy.anew : copy.button}</button>}
      </div>
      {open && <Panel lesson={lesson} onClose={() => setOpen(false)} />}
      {lesson.past && (
        <p className="dt2-lesson-past dt2-muted">{copy.before}{lesson.past.map(({ no, on }) => (
          <button key={no} type="button" className="dt2-btn-link" data-dt2-past={no} disabled={busy} onClick={() => { void openLesson(lesson, 'board', null, no) }}>{copy.look(no, dayText(on, locale))}</button>
        ))}</p>
      )}
    </>
  )
}

/** 换成新讲法要请导师来写：导师在忙先不能点。没成要说一声，`missed` 就是那句话。 */
function useRenew(): { readonly busy: boolean; readonly working: boolean; readonly missed: string | null; readonly go: (start: Promise<boolean>, why?: string) => void } {
  const { half: { none } } = useCourseText()
  const { busy, reply } = useCourse()
  const [missed, setMissed] = useState<string | null>(null)
  return { busy, working: reply?.tutorRunning === true, missed, go: (start, why = none) => { setMissed(null); void start.then((ok) => setMissed(ok ? null : why)) } }
}

/** 讲课的办法改进过，有一节才上到一半：就在「接着上」下面问一句，不用等上完，也不用删课重来。先问马上要接着上的那一节。 */
export function Halfway({ view: { lessons, next, phase } }: { readonly view: CourseView }): ReactNode {
  const copy = useCourseText().half
  const { busy, working, missed, go } = useRenew()
  const open = phase === 'draft' ? [] : lessons.filter(({ half }) => half && !half.kept)
  const lesson = open.find(({ id }) => id === next) ?? open[0]
  if (!lesson?.half) return null
  const { half: { part, rest } } = lesson
  const off = busy || working
  const no = lessons.indexOf(lesson) + 1
  return (
    <section className="dt2-old-route dt2-halfway" data-dt2-half={lesson.id}>
      <p>{rest ? copy.say(no, part) : copy.sayLast(no)}</p>
      <div className="dt2-row">
        {rest && <button type="button" className="dt2-btn" data-dt2-action="renew-rest" disabled={off} onClick={() => go(renewRest(lesson))}>{copy.rest}</button>}
        <button type="button" className="dt2-btn" data-dt2-action="renew-all" disabled={off} onClick={() => go(teachAgain(lesson))}>{copy.all}</button>
        <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-action="keep-lesson" disabled={busy} onClick={() => { void keepLesson(lesson) }}>{copy.keep}</button>
      </div>
      <p className="dt2-muted" role={working || missed ? 'status' : undefined}>{working ? copy.busy : missed ?? (rest ? copy.cost : copy.costAll)}</p>
    </section>
  )
}
/** 从主页点「接着上」会直接到白板，所以白板顶上也问一句。只剩最后一段就不问，先听完。 */
export function HalfwayBar({ lesson }: { readonly lesson: LessonView }): ReactNode {
  const { half: copy, failed } = useCourseText()
  const { busy, working, missed, go } = useRenew()
  const { renewing } = useCourse()
  if (renewing === lesson.id && working) return <p className="dt2-past-bar" role="status" data-dt2-renewing=""><Icon name="refresh" size={16} /><span>{copy.writing}</span></p>
  if (!lesson.half?.rest || lesson.half.kept) return null
  return (
    <p className="dt2-past-bar" data-dt2-half-bar={lesson.id}>
      <Icon name="refresh" size={16} /><span role={working || missed ? 'status' : undefined}>{working ? copy.barBusy : missed ?? copy.bar}</span>
      <button type="button" className="dt2-btn-link" data-dt2-action="renew-rest" disabled={busy || working} onClick={() => go(renewRest(lesson))}>{copy.rest}</button>
      <button type="button" className="dt2-btn-link" data-dt2-action="keep-lesson" disabled={busy} onClick={() => go(keepLesson(lesson), failed)}>{copy.keep}</button>
    </p>
  )
}

/** 路线是照旧规则排的，还有没上的课：问一句，点头了才重排。 */
export const isOldRoute = ({ phase, course: { plan }, lessons }: CourseView): boolean =>
  phase === 'learning' && plan !== undefined && (plan.rules ?? 0) < ROUTE_RULES && lessons.some(({ started }) => !started)
export function OldRoute({ view }: { readonly view: CourseView }): ReactNode {
  const copy = useCourseText().oldRoute
  const { busy, reply } = useCourse()
  const off = busy || reply?.tutorRunning === true
  if (!isOldRoute(view)) return null
  return (
    <section className="dt2-old-route" data-dt2-old-route="">
      <p>{copy.say}</p>
      <div className="dt2-row">
        <button type="button" className="dt2-btn" data-dt2-action="renew-plan" disabled={off} onClick={() => { void askPlan(copy.ask) }}>{copy.go}</button>
        <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-action="keep-plan" disabled={busy} onClick={() => { void keepPlan() }}>{copy.keep}</button>
      </div>
    </section>
  )
}
