/** 课里提到往年卷子的几处：这一节讲的考点考过几次、这道小测题照着哪一题出的。 */
import type { ReactNode } from 'react'
import { useState } from 'react'

import { pilesOf, questionName, questionOf } from '../../model/book/exam.js'
import type { CourseExam } from '../../model/book/exam.js'
import type { LessonView } from '../../model/course/types.js'
import { Clip } from '../book/clip.js'
import { useLocale } from '../text.js'
import { Icon } from '../ui/icons.js'
import { Line } from '../ui/words.js'
import { showPiles } from './state.js'
import { useCourseText } from './text.js'

/** 点一个考点，去看是哪几道题。 */
export function AskedBefore({ lesson, exam }: { readonly lesson: LessonView; readonly exam: CourseExam | undefined }): ReactNode {
  const copy = useCourseText()
  const piles = exam ? pilesOf(exam).filter(({ topic }) => lesson.exam?.includes(topic.id)) : []
  if (!exam || piles.length === 0) return null
  return (
    <ul className="dt2-asked" data-dt2-asked={piles.map(({ topic }) => topic.id).join(' ')}>
      {piles.map(({ topic, times }) => <li key={topic.id}><Icon name="cut" size={15} /><button type="button" className="dt2-btn-link" data-dt2-topic={topic.id} onClick={() => showPiles(topic.id)}><Line text={topic.name} /></button><span>{copy.askedBefore(times, exam.papers.length)}</span></li>)}
    </ul>
  )
}

/** 答完才说照着哪一题出的，原题就在旁边。 */
export function LikeThis({ like, exam }: { readonly like: string | undefined; readonly exam: CourseExam | undefined }): ReactNode {
  const copy = useCourseText()
  const locale = useLocale()
  const [open, setOpen] = useState(false)
  const found = like !== undefined && exam ? questionOf(exam, like) : undefined
  if (!found || like === undefined || !exam) return null
  const name = questionName(exam, like, locale)
  return (
    <div className="dt2-like" data-dt2-like={like}>
      <p><Icon name="cut" size={15} /><span>{copy.likeThis(name)}</span><button type="button" className="dt2-btn-link" data-dt2-action="see-original" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? copy.hideOriginal : copy.seeOriginal}</button></p>
      {open && <div className="dt2-snip"><Clip book={found.paper.book} cuts={found.question.cuts} start={found.question.start} say={`${name}：${found.question.start}`} /></div>}
    </div>
  )
}
