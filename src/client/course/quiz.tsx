/** 小测：一次一题，答完马上看对错和原因；最后只报答对几题，答错的可以让导师再讲。 */
import { QuestionFigure } from '../circuit/question.js'
import type { ReactNode } from 'react'
import { useEffect, useRef, useState } from 'react'

import { isRight, textOf } from '../../model/course/picks.js'
import { pointParts } from '../../model/course/types.js'
import type { CourseView, LessonView, QuizItem, QuizView } from '../../model/course/types.js'
import { Hero } from '../ui/hero.js'
import { Icon } from '../ui/icons.js'
import { TutorFace } from '../ui/tutor.js'
import { LikeThis } from './from-exam.js'
import { useGaugeText } from './gauge-text.js'
import { Often, oftenOf } from './often.js'
import { Waiting } from './parts.js'
import { Answers, Astray, QuestionCard } from './question-card.js'
import { answerQuiz, askAbout, askInChat, openLesson, quizSource, requestQuiz, showRoute, showTab, skipQuiz, useCourse } from './state.js'
import { useCourseText } from './text.js'
import { Line, Roomy, Words } from '../ui/words.js'
import { awaitsWork, WorkCard } from './work.js'

/** 全部未答对时，可以挑一个有依据的起点。先选反复错的那一处，再选有具体作答的题。 */
function OneStep({ lesson, view, quiz, again, onChat }: { lesson: LessonView; view: CourseView; quiz: QuizView; again: QuizItem | undefined; onChat: (() => void) | undefined }): ReactNode {
  const copy = useCourseText()
  const { busy } = useCourse()
  const [sent, setSent] = useState(false)
  const item = again ?? quiz.items.find(entry => entry.chosen != null) ?? quiz.items[0]
  if (!item) return null
  const home = view.lessons.find(entry => entry.id === item.older?.lesson) ?? lesson
  const number = item.older?.point ?? item.point
  const target = number && home.points[number - 1]
  const { term, text } = pointParts(target || item.question)
  const tryOne = async (): Promise<void> => {
    const picked = item.chosen == null ? undefined : textOf(item.options, item.chosen)
    if (!await askInChat(home, copy.oneStepAsk(item.question, picked), number ?? null, quizSource(lesson, quiz, item))) return
    setSent(true)
    onChat?.()
  }
  return <div data-dt2-first-step="">
    {again ? <Often view={view} lesson={lesson} item={again} onChat={onChat} lead /> : <p className="dt2-muted"><Line text={copy.oneStep(term ?? text)} /></p>}
    {sent ? <span role="status">{copy.askedOne}</span> :
      <button type="button" className={again ? 'dt2-btn-link' : 'dt2-btn dt2-btn-accent dt2-btn-lg'} data-dt2-action="try-one" disabled={busy} onClick={() => { void tryOne() }}><Icon name="quiz" size={16} />{copy.tryOne}</button>}
  </div>
}

/** 请导师在白板上把这一题讲一遍，边画边出声。答对的也能听；这一节还没有白板可回的，写在对话里。 */
function Hear({ lesson, quiz, item, onChat }: { readonly lesson: LessonView; readonly quiz: QuizView; readonly item: QuizItem; readonly onChat: (() => void) | undefined }): ReactNode {
  const copy = useCourseText()
  const { busy } = useCourse()
  const right = textOf(item.options, item.right)
  const explain = async (): Promise<void> => {
    const chose = textOf(item.options, item.chosen) || copy.unsure
    const text = isRight(item.chosen, item.right) ? copy.hearAsk(item.question, right) : copy.explainAsk(item.question, chose, right)
    if (await askAbout(lesson, text, quizSource(lesson, quiz, item)) === 'chat') onChat?.()
  }
  return <button type="button" className="dt2-btn-link" data-dt2-action="explain" disabled={busy} onClick={() => { void explain() }}><Icon name="hand" size={16} />{copy.explain}</button>
}

/** 答对几题画成一排格子，不算分数、不评级。 */
function Result({ view, lesson, quiz, onChat, onRetake }: { readonly view: CourseView; readonly lesson: LessonView; readonly quiz: QuizView; readonly onChat: (() => void) | undefined; readonly onRetake: () => void }): ReactNode {
  const copy = useCourseText()
  const { busy, error } = useCourse()
  const next = view.lessons.find(({ id }) => id === view.next)
  const items = [...quiz.items].sort((a, b) => Number(isRight(a.chosen, a.right)) - Number(isRight(b.chosen, b.right)))
  // 错了一半以上，先别催着往下走：反复错的那一处放最前面，没有反复错的就先带着练一道
  const shaky = quiz.correct * 2 < quiz.items.length
  const wrong = items.filter((item) => !isRight(item.chosen, item.right))
  const again = wrong.map((item) => ({ item, found: oftenOf(view, lesson, item) })).filter(({ found }) => found && !found.mended).sort((a, b) => b.found!.count - a.found!.count)[0]
  const onward = shaky || awaitsWork(lesson) ? 'dt2-btn dt2-btn-lg' : 'dt2-btn dt2-btn-accent dt2-btn-lg'
  return (
    <div className="dt2-cq-result" data-dt2-quiz-result={`${quiz.correct}/${quiz.items.length}`}>
      <header>
        <TutorFace size={56} mood="talk" />
        <h2>{copy.resultTitle(quiz.correct, quiz.items.length)}</h2>
        <span className="dt2-cq-row" aria-hidden="true">{quiz.items.map((item, i) => <i key={i} data-right={isRight(item.chosen, item.right)} />)}</span>
        {quiz.correct === 0 ? <OneStep key={quiz.no} view={view} lesson={lesson} quiz={quiz} again={again?.item} onChat={onChat} /> :
          <p className="dt2-muted">{quiz.correct === quiz.items.length ? copy.resultAll : items.some(item => item.chosen === null) ? copy.resultUnsure : copy.resultMore}</p>}
        {quiz.correct > 0 && shaky && again && <Often view={view} lesson={lesson} item={again.item} onChat={onChat} lead />}
        <div className="dt2-row">
          {/* 题先做完了，课还没听完：先回去听完 */}
          {lesson.kind === 'lesson' && !lesson.taught
            ? <button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" data-dt2-action="hear-rest" onClick={() => showTab('board')}>{copy.hearRest}</button>
            : next && next.id !== lesson.id
            ? <button type="button" className={onward} data-dt2-action="next-lesson" disabled={busy} onClick={() => { void openLesson(next) }}><Line text={copy.nextLesson(next.title)} /><Icon name="forward" /></button>
            : <button type="button" className={onward} onClick={showRoute}>{copy.toRoute}</button>}
          <button type="button" className="dt2-btn dt2-btn-lg" data-dt2-action="retake" disabled={busy} onClick={onRetake}>{copy.retake}</button>
        </div>
        {error && <p className="dt2-error" role="alert">{copy.failed}</p>}
      </header>
      {lesson.work && <WorkCard work={lesson.work} />}
      <Roomy><ul>
        {items.map((item, index) => {
          const right = isRight(item.chosen, item.right)
          return (
            <li key={index} data-right={right}>
              <Icon name={right ? 'check' : item.chosen === null ? 'quiz' : 'close'} size={18} />
              <div>
                <p className="dt2-missed-q"><Words text={item.question} /></p>
                <QuestionFigure circuit={item.circuit} lab={item.lab} figure={item.figure} compact />
                <Answers of={item} />
                <p className="dt2-muted"><Line text={item.why ?? ''} /></p>
                <Astray of={item} />
                <LikeThis like={item.like} exam={view.course.exam} />
                <Hear lesson={lesson} quiz={quiz} item={item} onChat={onChat} />
                {!right && item.chosen != null && <Often view={view} lesson={lesson} item={item} onChat={onChat} />}
              </div>
            </li>
          )
        })}
      </ul></Roomy>
    </div>
  )
}

export function Quiz({ view, lesson, onChat }: { readonly view: CourseView; readonly lesson: LessonView; readonly onChat: (() => void) | undefined }): ReactNode {
  const copy = useCourseText()
  const gauge = useGaugeText()
  const { reply, busy, error } = useCourse()
  const { quiz, kind, taught, depth } = lesson
  const running = reply?.tutorRunning === true
  const [asked, setAsked] = useState<number | null>(null)
  const ask = async (): Promise<void> => { setAsked(quiz?.no ?? 0); if (!await requestQuiz(lesson.id)) setAsked(null) }
  // 要了新的一份，导师停下来了却没出：回到上一份的成绩
  const began = useRef(false)
  useEffect(() => { if (asked === null) began.current = false; else if (running) began.current = true; else if (began.current) setAsked(null) }, [asked, running])
  /** 停在哪一份的哪一题。刚答完的那题要停下来看原因，点了才往下走；新的一份从头来。 */
  const [seen, setSeen] = useState<{ readonly no: number; readonly at: number } | null>(null)
  const topic = lesson.title
  // 要了新的一份，还没出来
  const request = view.course.quizRequest
  const renewing = (asked !== null && asked === (quiz?.no ?? 0)) || (depth !== undefined && request?.lessonId === lesson.id && request.after === (quiz?.no ?? 0))
  if (!quiz || (quiz.done && renewing)) {
    if (kind === 'test' || taught || renewing || (running && lesson.started && !lesson.at)) {
      if (kind === 'lesson' && !running && !renewing) {
        return <Hero topic={topic} say={depth ? gauge.oneNone : copy.quizNone}><button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" data-dt2-action="ask-quiz" disabled={busy} onClick={() => { void ask() }}>{copy.quizNow}</button>{error && <p className="dt2-error" role="alert">{copy.failed}</p>}</Hero>
      }
      return <Waiting topic={topic} say={copy.quizWriting} {...(kind === 'test' ? copy.testWritingHint : taught ? copy.quizWritingHint : copy.quizEarlyWritingHint)} onChat={onChat} />
    }
    return (
      <Hero topic={topic} title={copy.quizEarly} say={copy.quizEarlyHint} data-dt2-course="quiz-early">
        <div className="dt2-row">
          <button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" onClick={() => showTab('board')}>{copy.backToBoard}</button>
          <button type="button" className="dt2-btn dt2-btn-lg" data-dt2-action="ask-quiz" disabled={busy} onClick={() => { void ask() }}>{copy.quizNow}</button>
        </div>
        {error && <p className="dt2-error" role="alert">{copy.failed}</p>}
      </Hero>
    )
  }
  const total = quiz.items.length
  const at = seen?.no === quiz.no ? seen.at : quiz.answered
  const stay = (next: number): void => setSeen({ no: quiz.no, at: next })
  if (at >= total) return <Result view={view} lesson={lesson} quiz={quiz} onChat={onChat} onRetake={() => { void ask() }} />
  const item = quiz.items[at]!
  return (
    <div className="dt2-cq" data-dt2-course="quiz">
      <QuestionCard key={`${quiz.no}:${at}:${item.question}`} item={item} at={at} total={total} busy={busy} failed={error !== null} after={<><LikeThis like={item.like} exam={view.course.exam} /><Hear lesson={lesson} quiz={quiz} item={item} onChat={onChat} /></>} onPick={(choice) => { stay(at); void answerQuiz(lesson.id, quiz.no, at, choice) }} onNext={() => stay(at + 1)} onBack={() => stay(at - 1)} onSkip={() => { stay(at); void skipQuiz(lesson.id, quiz.no, at) }} />
    </div>
  )
}
