/** 路线的主体：一个单元一张卡，卡里是一条路；点开一站，看它讲哪几个知识点、每个走到哪了。也能换成一份从头列到尾的目录。 */
import type { ReactNode } from 'react'

import type { CourseExam } from '../../model/book/exam.js'
import { nameOfBook, pageName, shortName } from '../../model/book/types.js'
import type { CourseBook } from '../../model/book/types.js'
import { isWalk } from '../../model/course/gauge.js'
import { isAgain, isNewcomer, lessonKey, midQuiz, pointParts } from '../../model/course/types.js'
import type { LessonView, PointView } from '../../model/course/types.js'
import { unitsOf } from '../../model/course/units.js'
import { englishOf } from '../../model/lecture/sheet.js'
import type { Unit } from '../../model/course/units.js'
import { useBookText } from '../book/text.js'
import { useWebText } from '../book/web-text.js'
import type { Locale } from '../../model/schema.js'
import { useLocale } from '../text.js'
import { Icon } from '../ui/icons.js'
import type { IconName } from '../ui/icons.js'
import { Line } from '../ui/words.js'
import { ShareButton } from '../lecture/share.js'
import { Again } from './again.js'
import { PausedAt } from './check.js'
import { AskedBefore } from './from-exam.js'
import { gaugeText, useGaugeText } from './gauge-text.js'
import { MoreButton, MoreHere } from './more.js'
import { MendButton } from './often.js'
import { makeUp, openLesson, useCourse } from './state.js'
import { lengthText, useCourseText } from './text.js'
import type { CourseCopy } from './text.js'
import { Pips, pointState, Track } from './track.js'
import type { PointState, StopState } from './track.js'
import { WorkLine } from './work.js'
import { AdvancedExamCard } from '../advanced/course-exam.js'

/** 上到哪了。只说事实。 */
export function lessonState(copy: CourseCopy, lesson: LessonView, locale: Locale): string {
  const { quiz, taught, at } = lesson
  if (isAgain(lesson)) return copy.again.state(at?.part, at?.title)
  if (quiz && quiz.done && !isWalk(lesson)) return copy.quizResult(quiz.correct, quiz.items.length)
  if (quiz && !quiz.done && quiz.answered > 0) return copy.quizOpen(quiz.answered, quiz.items.length)
  if (taught && isWalk(lesson)) return gaugeText(locale).walked(quiz?.done ? quiz.items.length : 0, quiz?.correct ?? 0)
  if (taught) return copy.taught
  return at ? copy.at(at.part, at.title) : copy.notStarted
}

/** 这一节现在该做什么。`only` 时只给最要紧的那一个，带上课的名字，放在页面最上面。 */
export function Actions({ lesson, main, only }: { readonly lesson: LessonView; readonly main: boolean; readonly only?: string }): ReactNode {
  const copy = useCourseText()
  const gauge = useGaugeText()
  const { busy } = useCourse()
  const { kind, started, taught, done, quiz } = lesson
  const button = (label: string, tab: 'board' | 'quiz', first: boolean): ReactNode => (
    <button type="button" className={first && main ? 'dt2-btn dt2-btn-accent' : 'dt2-btn'} data-dt2-open={`${lesson.id}:${tab}`} disabled={busy} onClick={() => { void openLesson(lesson, tab) }}>{only && first ? <Line text={copy.goOn(label, only)} /> : label}</button>
  )
  if (kind === 'test') return button(done ? copy.seeQuiz : started ? copy.go : copy.startTest, 'quiz', true)
  if (!started) return button(copy.start, 'board', true)
  if (isAgain(lesson)) return <>{button(lesson.at ? copy.again.goOn : copy.again.go, 'board', true)}{only === undefined && quiz && (quiz.done || midQuiz(lesson)) && button(quiz.done ? copy.seeQuiz : copy.goOnQuiz, 'quiz', false)}</>
  if (midQuiz(lesson)) return <>{button(copy.goOnQuiz, 'quiz', true)}{only === undefined && button(taught ? copy.look : copy.backToBoard, 'board', false)}</>
  if (!taught) return button(copy.go, 'board', true)
  if (isWalk(lesson)) return <>{button(copy.look, 'board', true)}{only === undefined && button(quiz?.done ? copy.seeQuiz : gauge.one, 'quiz', false)}</>
  return <>{button(quiz?.done ? copy.seeQuiz : copy.goQuiz, 'quiz', true)}{only === undefined && button(copy.look, 'board', false)}</>
}

const MARKS: Record<PointState, IconName | null> = { none: null, heard: 'sound', right: 'check', missed: 'refresh', unfound: 'search' }
/** 讲过的才能跳回去。备好了还没听到的，从「接着上」进去；整节放完了还找不到在哪讲的，请导师补讲。 */
function Points({ lesson, draft }: { readonly lesson: LessonView; readonly draft: boolean }): ReactNode {
  const { reply } = useCourse()
  const view = reply?.view
  const copy = useCourseText()
  const { busy } = useCourse()
  const row = (point: string, mark: PointView, no: number): ReactNode => {
    const state = pointState(mark)
    const icon = MARKS[state]
    const { term, text } = pointParts(point)
    return (
      <li key={point} data-point={state}>
        <span className="dt2-point-dot" aria-hidden="true">{icon && <Icon name={icon} size={13} />}</span>
        <span>{term && <b><Line text={term} /></b>}<Line text={text} /></span>
        {!draft && lesson.kind === 'lesson' && <small>{[mark.unfound && copy.pointStates.unfound, mark.asked > 0 ? copy.pointScore(mark.right, mark.asked) : !mark.unfound && copy.pointStates[state], (mark.slips?.length ?? 0) > 1 && copy.slipTimes(mark.slips!.length, mark.again?.mended === true)].filter(Boolean).join(' · ')}</small>}
        {mark.part !== undefined && state !== 'none' && <button type="button" className="dt2-btn-link" data-dt2-part={mark.part} disabled={busy} onClick={() => { void openLesson(lesson, 'board', mark.part, lesson.heardIn ?? null) }}>{copy.toPart}</button>}
        {!draft && mark.unfound && <button type="button" className="dt2-btn-link" data-dt2-make-up={no} disabled={busy} onClick={() => { void makeUp(lesson, no, copy.makeUpAsk(no, term || text)) }}>{copy.makeUp}</button>}
        {!draft && view && !mark.unfound && <span className="dt2-point-more"><MendButton view={view} lesson={lesson} no={no} /></span>}
      </li>
    )
  }
  if (lesson.points.length === 0) return lesson.kind === 'test' ? <p className="dt2-muted">{copy.testPoints}</p> : null
  return <ul className="dt2-points">{lesson.points.map((point, i) => row(point, lesson.marks[i]!, i + 1))}</ul>
}

/** 照着学习者自己的哪本书、第几页讲。 */
function FromBook({ lesson: { pages }, books }: { readonly lesson: LessonView; readonly books: readonly CourseBook[] }): ReactNode {
  const copy = useBookText()
  const web = useWebText()
  const locale = useLocale()
  const book = pages && books.find(({ id }) => id === pages.book)
  if (!pages || !book) return null
  const name = shortName(nameOfBook(book), book.article ? 48 : undefined)
  return <p className="dt2-lesson-book" data-dt2-pages={`${pages.from}-${pages.to}`}><Icon name="book" size={16} />{copy.fromBook}{locale === 'zh' ? `《${name}》` : ` ${name}, `}{pageName(book, pages.from, pages.to, locale)}{book.source && <> · <a href={book.source.url} target="_blank" rel="noopener noreferrer">{web.site} ↗</a></>}</p>
}

/** 一节课的名字：专业名词，后面跟英文。 */
export const LessonName = ({ lesson: { title, en: also } }: { readonly lesson: Pick<LessonView, 'title' | 'en'> }): ReactNode => {
  const en = englishOf({ word: title, en: also })
  return <span className="dt2-name"><b><Line text={title} /></b>{en && <i lang="en">{en}</i>}</span>
}

/** 复习的一节：这几块当时在哪一堆，决定讲多细。没学过、来速通的，谈不上忘没忘，不写。 */
function DepthTag({ depth }: Pick<LessonView, 'depth'>): ReactNode {
  const copy = useGaugeText()
  const { reply } = useCourse()
  return depth && !(reply?.view && isNewcomer(reply.view.course)) ? <em className="dt2-depth" data-depth={depth}>{copy.depth[depth]}</em> : null
}

export interface UnitsProps {
  readonly exam?: CourseExam | undefined
  readonly books?: readonly CourseBook[] | undefined
  readonly lessons: readonly LessonView[]
  readonly next: string | null
  readonly draft: boolean
  readonly list: boolean
  readonly open: string | null
  readonly today: number | undefined
  readonly dayName: (day: number) => string
  /** 刚加上的那几节。 */
  readonly added: ReadonlySet<string>
  /** 是在「学细一点」里加好的，问的那块可以收起来了。 */
  readonly grown: boolean
  /** 由增强设计生成的课程才显示只读往年考点。 */
  readonly advanced?: boolean | undefined
  readonly onOpen: (id: string) => void
}

export function Units({ exam, books = [], lessons, next, draft, list, open, today, dayName, added, grown, advanced = false, onOpen }: UnitsProps): ReactNode {
  const copy = useCourseText()
  const { sessionId } = useCourse()
  const locale = useLocale()
  const units = unitsOf(lessons)
  const stateOf = (lesson: LessonView): StopState => (lesson.done ? 'done' : lesson.id === next && !draft ? 'now' : 'todo')
  const lessonNo = (lesson: LessonView): number => lessons.indexOf(lesson) + 1
  /** `named`：上面那一行已经写了名字的，就不再写一遍。 */
  const detail = (lesson: LessonView, named = false): ReactNode => (
    <article key={lesson.id} className="dt2-lesson" data-dt2-detail={lesson.id} data-state={stateOf(lesson)}>
      <header>
        {!named && <h3>{lesson.kind === 'test' ? <em>{copy.test}</em> : <span>{copy.fromLesson(lessonNo(lesson))}</span>}<LessonName lesson={lesson} /><DepthTag depth={lesson.depth} /></h3>}
        <p className="dt2-muted">{dayName(lesson.day)} · {lengthText(copy, lesson.minutes)}{!draft && <> · <Line text={lessonState(copy, lesson, locale)} /></>}</p>
        {!named && lesson.ask && <p className="dt2-lesson-ask"><Line text={lesson.ask} /></p>}
      </header>
      <FromBook lesson={lesson} books={books} />
      <AskedBefore lesson={lesson} exam={exam} />
      {advanced && <AdvancedExamCard lessonId={lesson.id} />}
      {lesson.goal && <p className="dt2-lesson-goal"><Line text={lesson.goal} /></p>}
      <Points lesson={lesson} draft={draft} />
      <PausedAt lesson={lesson} />
      {!draft && <WorkLine lesson={lesson} lessons={lessons} />}
      {!draft && <Again lesson={lesson}><Actions lesson={lesson} main={false} />{lesson.kind === 'lesson' && lesson.taught && sessionId && <ShareButton lessonKey={lessonKey(sessionId, lesson.id)} title={lesson.title} />}</Again>}
    </article>
  )
  /** 目录里的一行：第几节、叫什么、要弄明白什么、哪天、多久。点开就在原地展开。 */
  const line = (lesson: LessonView): ReactNode => {
    const [state, on] = [stateOf(lesson), open === lesson.id]
    const isToday = !draft && !lesson.done && lesson.day === today
    return (
      <li key={lesson.id} className="dt2-line" data-state={state} data-open={on ? '' : undefined}>
        <button type="button" className="dt2-line-open" data-dt2-lesson={lesson.id} data-kind={lesson.kind} aria-expanded={on} onClick={() => onOpen(on ? '' : lesson.id)}>
          <span className="dt2-line-no">{state === 'done' ? <Icon name="check" size={15} /> : lesson.kind === 'test' ? <Icon name="quiz" size={15} /> : lessonNo(lesson)}</span>
          <span className="dt2-line-name"><span><LessonName lesson={lesson} /><DepthTag depth={lesson.depth} /></span>{added.has(lesson.id) && <em className="dt2-new">{copy.more.added}</em>}{lesson.ask && <small><Line text={lesson.ask} /></small>}</span>
          {!draft && lesson.kind === 'lesson' && <Pips marks={lesson.marks} />}
          <span className="dt2-line-when">{isToday ? <em>{copy.today}</em> : copy.day(lesson.day)}</span>
          <span className="dt2-line-long">{lengthText(copy, lesson.minutes)}</span>
          <Icon name="down" size={16} />
        </button>
        {on && detail(lesson, true)}
      </li>
    )
  }
  const facts = ({ lessons: own }: Unit<LessonView>): string => {
    const done = own.filter((lesson) => lesson.done).length
    const points = own.reduce((sum, lesson) => sum + (lesson.kind === 'lesson' ? lesson.points.length : 0), 0)
    return [draft || done === 0 ? copy.unitSize(own.length, points) : copy.unitDone(done, own.length), lengthText(copy, own.reduce((sum, { minutes }) => sum + minutes, 0))].join(' · ')
  }
  return (
    <ol className="dt2-units" data-view={list ? 'list' : 'map'}>
      {units.map((unit, u) => {
        const chosen = unit.lessons.find(({ id }) => id === open)
        const name = unit.name ?? unit.lessons[0]!.title
        return (
          <li key={unit.from} className={`dt2-unit dt2-unit-${u % 4}`} data-done={unit.lessons.every(({ done }) => done) ? '' : undefined}>
            {units.length > 1 && (
              <>
                <header className="dt2-unit-head">
                  <b aria-hidden="true">{u + 1}</b>
                  <div><p>{copy.unit(u + 1)}</p><h2><Line text={name} /></h2></div>
                  <div className="dt2-unit-side"><small>{facts(unit)}</small><MoreButton unit={name} /></div>
                </header>
                <MoreHere unit={name} added={grown} />
              </>
            )}
            {list ? <ul className="dt2-unit-list">{unit.lessons.map(line)}</ul> : (
              <>
                <Track open={open} onOpen={onOpen} stops={unit.lessons.map((lesson) => ({ lesson, no: lessonNo(lesson), state: stateOf(lesson), added: added.has(lesson.id), today: !draft && !lesson.done && lesson.day === today }))} />
                {chosen && detail(chosen)}
              </>
            )}
          </li>
        )
      })}
    </ol>
  )
}

/** 小点是什么意思。还没有任何进展时不用讲。 */
export function Legend({ lessons }: { readonly lessons: readonly LessonView[] }): ReactNode {
  const copy = useCourseText()
  if (!lessons.some(({ marks }) => marks.some((mark) => pointState(mark) !== 'none'))) return null
  const sample = (state: PointState): PointView => ({ heard: state !== 'none', asked: state === 'right' || state === 'missed' ? 1 : 0, right: state === 'right' ? 1 : 0, missed: state === 'missed', unfound: state === 'unfound' })
  // 没找到的不多见，有才列
  const states: readonly PointState[] = ['none', 'heard', 'right', 'missed', ...(lessons.some(({ marks }) => marks.some((mark) => pointState(mark) === 'unfound')) ? ['unfound' as const] : [])]
  return <p className="dt2-legend"><span>{copy.legend}</span>{states.map((state) => <span key={state}><Pips marks={[sample(state)]} />{copy.pointStates[state]}</span>)}</p>
}
