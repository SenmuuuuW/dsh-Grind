/** 课后题：写过程，交给导师，看他说从哪一步开始不对。一道题从头到尾都在这一页。 */
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

import type { Course, CourseView, LessonView } from '../../model/course/types.js'
import { asksBridge, isHandedIn, lastTurn, troubleIn, wantsWork } from '../../model/course/work.js'
import type { Work, WorkReview } from '../../model/course/work.js'
import { QuestionFigure } from '../circuit/question.js'
import { Icon } from '../ui/icons.js'
import { TutorFace } from '../ui/tutor.js'
import { Line, Roomy, Words } from '../ui/words.js'
import { HandDesk } from '../write/desk.js'
import { placed, Steps } from '../write/steps.js'
import { useStalled } from './parts.js'
import { freshen, openLesson, showRoute, showTab, useCourse } from './state.js'
import { useCourseText } from './text.js'
import { answerBridge, handIn, hasDraft, inkOf, keepInk, readAgain, skipWork, switchWork, useDraft } from './work-state.js'
import { useWorkText } from './work-text.js'
import type { WorkCopy } from './work-text.js'

const verdictText = (copy: WorkCopy, { verdict, line = 0 }: WorkReview): string => (verdict === 'right' ? copy.right : verdict === 'wrong' ? copy.wrong(line) : verdict === 'stuck' ? copy.halt(line) : copy.unread(line))
const stateText = (copy: WorkCopy, work: Work): string => {
  const review = lastTurn(work)?.review
  return isHandedIn(work) ? copy.states.handed : review ? verdictText(copy, review) : work.skippedAt ? copy.states.skipped : copy.states.todo
}
/** 还等着他写的：没交过，也没说不做。 */
export const awaitsWork = (lesson: LessonView): boolean => lesson.work !== undefined && lesson.work.turns.length === 0 && !lesson.work.skippedAt

function Review({ review }: { readonly review: WorkReview }): ReactNode {
  const copy = useWorkText()
  return (
    <div className="dt2-work-said" data-verdict={review.verdict} data-dt2-work-review={review.verdict}>
      <TutorFace size={40} mood="talk" />
      <div><b>{verdictText(copy, review)}</b><Words text={review.say} /></div>
    </div>
  )
}

function Editor({ lesson, work, review, onSent }: { readonly lesson: LessonView; readonly work: Work; readonly review: WorkReview | undefined; readonly onSent: () => void }): ReactNode {
  const copy = useWorkText()
  const { busy } = useCourse()
  const [lines, setLines] = useDraft(work)
  const at = useRef(Math.max(0, lines.length - 1))
  const [desk, setDesk] = useState(() => inkOf(work) !== undefined)
  const [given, setGiven] = useState<File>()
  /** 手写板上还有没认成文字的：先提醒，不让它悄悄丢了。 */
  const [left, setLeft] = useState(false)
  const [nudged, setNudged] = useState(0)
  const empty = lines.every((line) => line.trim() === '')
  const send = async (stuck: boolean): Promise<void> => {
    if (left) { setNudged((n) => n + 1); return }
    if (await handIn(work, lines, stuck)) onSent()
  }
  return (
    <>
      <Steps lines={lines} at={at} mark={review?.line} disabled={busy} label={copy.step} first={copy.first} onChange={setLines} onImage={(file) => { setGiven(file); setDesk(true) }}>
        {!desk && <button type="button" className="dt2-btn dt2-work-hand" data-dt2-hand="open" disabled={busy} onClick={() => setDesk(true)}><Icon name="write" />{copy.byHand}</button>}
      </Steps>
      {desk && <HandDesk disabled={busy} start={inkOf(work)} onKeep={(strokes) => keepInk(work, strokes)} given={given} onLeft={setLeft} nudged={nudged} onClose={() => { setDesk(false); setGiven(undefined) }}
        onText={(added) => { const next = placed(lines.length > 0 ? lines : [''], at.current, added); at.current = next.at; setLines(next.lines) }} />}
      <div className="dt2-work-send">
        <button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" data-dt2-action="work-send" disabled={busy || (empty && !left)} onClick={() => { void send(false) }}>{copy.send}</button>
        <button type="button" className="dt2-btn dt2-btn-lg" data-dt2-action="work-stuck" title={copy.stuckHint} disabled={busy} onClick={() => { void send(true) }}><Icon name="hand" size={16} />{copy.stuck}</button>
        {work.turns.length === 0 && !work.skippedAt && <button type="button" className="dt2-btn-link" data-dt2-action="work-skip" disabled={busy} onClick={() => { void skipWork(lesson).then((done) => { if (done) showTab('quiz') }) }}>{copy.skip}</button>}
      </div>
      <small className="dt2-muted">{work.skippedAt ? copy.skipped : copy.kept}</small>
    </>
  )
}

/** 导师说前面缺一块。加不加这一节，学习者定。 */
function Bridge({ lesson, work }: { readonly lesson: LessonView; readonly work: Work }): ReactNode {
  const copy = useWorkText()
  const { busy, reply } = useCourse()
  const before = troubleIn(work)?.before
  if (!before || work.bridge === 'no') return null
  if (work.bridge === 'yes') return <p className="dt2-muted" role="status">{reply?.tutorRunning ? copy.bridging : copy.bridged}</p>
  return (
    <div className="dt2-work-bridge" data-dt2-work-bridge="">
      <b><Line text={copy.bridge(before.title)} /></b>
      <p><Line text={before.why} /></p>
      <p>{copy.bridgeAsk}</p>
      <div className="dt2-row">
        <button type="button" className="dt2-btn dt2-btn-accent" data-dt2-action="bridge-yes" disabled={busy} onClick={() => { void answerBridge(lesson, true) }}>{copy.bridgeYes}</button>
        <button type="button" className="dt2-btn" data-dt2-action="bridge-no" disabled={busy} onClick={() => { void answerBridge(lesson, false) }}>{copy.bridgeNo}</button>
      </div>
    </div>
  )
}

export function WorkPage({ view, lesson, work, onChat }: { readonly view: CourseView; readonly lesson: LessonView; readonly work: Work; readonly onChat: (() => void) | undefined }): ReactNode {
  const copy = useWorkText()
  const course = useCourseText()
  const { reply, busy, error } = useCourse()
  const stalled = useStalled()
  const turn = lastTurn(work)
  const review = turn?.review
  const handed = isHandedIn(work)
  const [editing, setEditing] = useState(() => turn === undefined || (!handed && hasDraft(work)))
  // 停住的那一步要放进下一节的开头：早就备好的，趁还没点开重写
  // 导师每看完一次试一次：改对了再交，开头还得换回来；没叫到也不一直叫
  const stale = reply?.tutorRunning === true || !reply?.stale ? undefined : `${reply.stale} ${review?.at}`
  const tried = useRef<string>()
  useEffect(() => { if (stale !== undefined && tried.current !== stale) { tried.current = stale; void freshen() } }, [stale])
  const next = view.lessons.find(({ id }) => id === view.next && id !== lesson.id)
  const writing = editing && !handed
  const fix = review?.verdict === 'wrong' || review?.verdict === 'unread'
  return (
    <div className="dt2-work" data-dt2-work={handed ? 'handed' : writing ? 'writing' : review?.verdict}>
      <header>
        <p className="dt2-muted">{copy.title}</p>
        <div className="dt2-work-q"><Roomy><Words text={work.question} /></Roomy></div>
        <QuestionFigure circuit={work.circuit} figure={work.figure} answered={false} />
        {writing && !review && <p className="dt2-muted">{copy.hint}</p>}
      </header>
      {writing ? <>{review && <Review review={review} />}<Editor lesson={lesson} work={work} review={review} onSent={() => setEditing(false)} /></> : (
        <>
          {turn && turn.lines.length > 0 && <ol className="dt2-written" data-still="">{turn.lines.map((line, i) => <li key={i} data-mark={review?.line === i + 1 ? review.verdict : undefined}><span aria-hidden="true">{i + 1}</span><p>{line}</p></li>)}</ol>}
          {handed ? (
            <div className="dt2-work-said" role="status">
              <TutorFace size={40} mood={stalled ? 'calm' : 'think'} />
              <div><p>{stalled ? copy.stopped : copy.reading}</p>{stalled && <div className="dt2-row"><button type="button" className="dt2-btn dt2-btn-accent" data-dt2-action="work-again" disabled={busy} onClick={() => { void readAgain(lesson) }}>{copy.again}</button>{onChat && <button type="button" className="dt2-btn" onClick={onChat}>{course.openChat}</button>}</div>}</div>
            </div>
          ) : review && (
            <>
              <Review review={review} />
              <Bridge lesson={lesson} work={work} />
              {!asksBridge(work) && (
                <div className="dt2-work-send">
                  {review.verdict !== 'right' && <button type="button" className={fix ? 'dt2-btn dt2-btn-accent dt2-btn-lg' : 'dt2-btn dt2-btn-lg'} data-dt2-action="work-edit" disabled={busy} onClick={() => setEditing(true)}><Icon name="edit" size={16} />{copy.edit}</button>}
                  {next ? <button type="button" className={fix ? 'dt2-btn dt2-btn-lg' : 'dt2-btn dt2-btn-accent dt2-btn-lg'} data-dt2-action="next-lesson" disabled={busy} onClick={() => { void openLesson(next) }}><Line text={next.begins?.lesson === lesson.id ? copy.nextFrom(next.title) : copy.next(next.title)} /><Icon name="forward" /></button>
                    : <button type="button" className={fix ? 'dt2-btn dt2-btn-lg' : 'dt2-btn dt2-btn-accent dt2-btn-lg'} onClick={showRoute}>{course.toRoute}</button>}
                </div>
              )}
            </>
          )}
        </>
      )}
      {error && <p className="dt2-error" role="alert">{course.failed}</p>}
    </div>
  )
}

/** 小测成绩下面的那一张：还有一道课后题，或者写到哪了。 */
export function WorkCard({ work }: { readonly work: Work }): ReactNode {
  const copy = useWorkText()
  const todo = work.turns.length === 0
  return (
    <section className="dt2-work-card" data-dt2-work-card={todo ? 'todo' : 'done'}>
      <Icon name="write" />
      <div><b>{todo ? copy.card : copy.now(stateText(copy, work))}</b><div className="dt2-work-q"><Roomy><Words text={work.question} /></Roomy></div>{todo && <small className="dt2-muted">{copy.cardHint}</small>}</div>
      <button type="button" className={todo && !work.skippedAt ? 'dt2-btn dt2-btn-accent' : 'dt2-btn'} data-dt2-action="open-work" onClick={() => showTab('work')}>{hasDraft(work) ? copy.cardOn : todo ? copy.cardGo : copy.cardSee}</button>
    </section>
  )
}

/** 课程目录里的一行：课后题写到哪了，这一节的开头先讲什么。 */
export function WorkLine({ lesson, lessons }: { readonly lesson: LessonView; readonly lessons: readonly LessonView[] }): ReactNode {
  const copy = useWorkText()
  const { work, begins, done } = lesson
  const from = begins && !done ? lessons.findIndex(({ id }) => id === begins.lesson) : -1
  if (!work && from < 0) return null
  return (
    <>
      {from >= 0 && <p className="dt2-work-line" data-dt2-begins={begins!.lesson}><Icon name="write" size={16} />{copy.begins(from + 1, begins!.line)}</p>}
      {work && <p className="dt2-work-line"><Icon name="write" size={16} />{copy.now(stateText(copy, work))}<button type="button" className="dt2-btn-link" data-dt2-work-open={lesson.id} onClick={() => { void openLesson(lesson, 'work') }}>{hasDraft(work) ? copy.cardOn : work.turns.length === 0 ? copy.cardGo : copy.cardSee}</button></p>}
    </>
  )
}

/** 整门课留不留课后题，和讲法、学法放在一起。 */
export function WorkSwitch({ course }: { readonly course: Course }): ReactNode {
  const copy = useWorkText()
  const { busy } = useCourse()
  const on = wantsWork(course)
  return (
    <div className="dt2-ways-axis" role="group" aria-label={copy.switch} data-dt2-ways="homework" data-now={on ? 'on' : 'off'}>
      <b>{copy.switch}</b>
      <div>
        <div className="dt2-ways-row">
          {([true, false] as const).map((value) => <button key={String(value)} type="button" className="dt2-way" aria-pressed={on === value} disabled={busy} data-dt2-homework={value ? 'on' : 'off'} onClick={() => { if (on !== value) void switchWork(value) }}>{on === value && <Icon name="check" size={14} />}{value ? copy.on : copy.off}</button>)}
        </div>
        <p className="dt2-muted">{on ? copy.onHint : copy.offHint}</p>
      </div>
    </div>
  )
}
