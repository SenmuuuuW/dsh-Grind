/** 同一个知识点错过两次以上：照实说错过几次，点一下就请导师专门补这一处。 */
import { useState } from 'react'
import type { ReactNode } from 'react'

import { pointParts } from '../../model/course/types.js'
import type { CourseView, LessonView, QuizItem } from '../../model/course/types.js'
import { Icon } from '../ui/icons.js'
import { Line } from '../ui/words.js'
import { makeUp, openLesson, quizSource, useCourse } from './state.js'
import type { QuestionSource } from './state.js'
import { useCourseText } from './text.js'

/** `no`：第几个知识点，从 1 数起。 */
type Chat = { readonly onChat?: (() => void) | undefined; /** 这一页上最该点的就是它，画成大按钮。 */ readonly lead?: boolean }
export function MendButton({ view, lesson, no, onChat, source, lead }: Chat & { readonly view: CourseView; readonly lesson: LessonView; readonly no: number; readonly source?: QuestionSource | undefined }): ReactNode {
  const copy = useCourseText()
  const { busy } = useCourse()
  const [sent, setSent] = useState(false)
  const [mark, point] = [lesson.marks[no - 1], lesson.points[no - 1]]
  const zh = view.course.locale === 'zh'
  const unsure = mark?.uncertain?.length
  const look = lead ? 'dt2-btn dt2-btn-accent dt2-btn-lg' : 'dt2-btn-link'
  if (!mark?.again || point === undefined) return unsure ? <small>{zh ? '说不准 ' + unsure + ' 次' : 'Unsure ' + unsure + ' time(s)'}</small> : null
  const { mend, mended, since, count } = mark.again
  const target = mend && view.lessons.find(entry => entry.id === mend.lesson && entry.kind === 'lesson')
  const progress = since > 0 && <small>{zh ? '后来独立答对 ' + since + ' 道新题' : since + ' fresh question(s) right since'}</small>
  if (target && mend) {
    const action = mended ? (zh ? '重听补讲' : 'Replay explanation') : (zh ? '补讲已备好，回白板听' : 'Explanation ready. Return to the board')
    return <>{progress}<button type="button" className={look} data-dt2-hear-mend={no} disabled={busy} onClick={() => { void openLesson(target, 'board', mend.part, mend.telling ?? null) }}>
      <Icon name="sound" size={16} />{action}
    </button></>
  }
  const { term, text } = pointParts(point)
  const slips = (mark.slips ?? []).slice(-Math.min(3, count ?? 3)).map(({ in: id, on, question, chose }) =>
    copy.slipText(view.lessons.findIndex((one) => one.id === id) + 1, on, question, chose === null ? copy.unsure : chose.slice(0, 120)))
  const help = async (): Promise<void> => {
    if (await makeUp(lesson, no, copy.mendAsk(term ?? text, slips.join(copy.slipJoin)), source) !== 'chat') return
    setSent(true)
    onChat?.()
  }
  if (sent) return <span role="status">{view.course.locale === 'zh' ? '已在对话里请导师补讲' : 'Asked the tutor in chat'}</span>
  return (
    <>{progress}<button type="button" className={look} data-dt2-mend={no} disabled={busy} onClick={() => { void help() }}>
      <Icon name="hand" size={16} />{copy.mend}
    </button></>
  )
}

/** 这一题考的是哪一处、错过几次。没有反复错就没有。 */
export function oftenOf(view: CourseView, lesson: LessonView, item: QuizItem): { readonly home: LessonView; readonly point: number; readonly count: number; readonly mended: boolean } | null {
  const { lesson: id, point } = item.older ?? { lesson: lesson.id, point: item.point }
  const home = view.lessons.find((one) => one.id === id)
  const mark = point === undefined ? undefined : home?.marks[point - 1]
  if (!home || !mark?.again || point === undefined) return null
  return { home, point, count: mark.again.count ?? mark.slips?.length ?? 0, mended: mark.again.mended }
}

/** 小测结果里，答错的这一题考的正是反复错的那一处。`lead`：放在结果页最上面，先补这一处再往下学。 */
export function Often({ view, lesson, item, onChat, lead }: Chat & { readonly view: CourseView; readonly lesson: LessonView; readonly item: QuizItem }): ReactNode {
  const copy = useCourseText()
  const found = oftenOf(view, lesson, item)
  if (!found) return null
  const { home, point, count } = found
  const { term, text } = pointParts(home.points[point - 1]!)
  const said = <span>{copy.often(count)}<b><Line text={term ?? text} /></b></span>
  const button = <MendButton view={view} lesson={home} no={point} onChat={onChat} source={quizSource(lesson, lesson.quiz, item)} {...(lead ? { lead } : {})} />
  return lead ? <><p className="dt2-muted" data-dt2-first-mend={point}>{said}</p>{button}</> : <p className="dt2-often" data-dt2-often={point}>{said}{button}</p>
}
