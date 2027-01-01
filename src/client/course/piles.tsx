/**
 * 考点页：把往年卷子上的题一道道剪下来，考同一个考点的叠成一摞。叠得多高就是考过几次，一眼看得出来，不用读表格。
 *
 * - 次数是程序数的。这里只说这几张卷子里考过几次，不说下次考不考。
 * - 复习哪几摞由学习者挑；哪道题放错了，自己换一摞，次数跟着变。
 */
import type { CSSProperties, ReactNode } from 'react'
import { useEffect, useRef } from 'react'

import { looseOf, paperName, pilesOf, questionName, questionNo, questionOf } from '../../model/book/exam.js'
import type { CourseExam, Pile } from '../../model/book/exam.js'
import { pageName, shortName } from '../../model/book/types.js'
import type { CourseView } from '../../model/course/types.js'
import { plainMath } from '../../model/lecture/labels.js'
import { Clip } from '../book/clip.js'
import { useLocale } from '../text.js'
import { AnswerRow } from '../ui/answer.js'
import { Icon } from '../ui/icons.js'
import { TutorFace } from '../ui/tutor.js'
import { askSort, choosePiles, moveQuestion, openPile, sendPiles, showRoute, useCourse } from './state.js'
import { useCourseText } from './text.js'
import { Line } from '../ui/words.js'

/** 纸条一张张往上叠，每张露出这么高的边。题太多就压紧一点。 */
const EDGE = 11
const TALLEST = 170
/** 手叠的，不会对得整整齐齐。同一张每次都歪成一样。 */
const lean = (at: number): CSSProperties => ({ transform: `translateX(${((at * 53) % 9) - 4}px) rotate(${(((at * 37) % 11) - 5) * 0.32}deg)` })

function Stack({ exam, pile, most }: { readonly exam: CourseExam; readonly pile: Pile; readonly most: number }): ReactNode {
  const copy = useCourseText()
  const edge = Math.min(EDGE, TALLEST / Math.max(1, most - 1))
  const top = questionOf(exam, pile.topic.questions.find((id) => questionOf(exam, id)) ?? '')
  return (
    <span className="dt2-heap" style={{ paddingBottom: (pile.times - 1) * edge }}>
      {Array.from({ length: pile.times - 1 }, (_, i) => <i key={i} style={{ ...lean(pile.times - i), top: (pile.times - 1 - i) * edge }} />)}
      <span className="dt2-heap-top" style={lean(pile.topic.name.length)}>{top && <Clip book={top.paper.book} cuts={top.question.cuts} peek start={top.question.start} />}</span>
      <em>{copy.times(pile.times)}</em>
    </span>
  )
}

/** 摊开一摞：每道题都看得到原样，写着是哪张卷子第几题。 */
function Spread({ exam, ids, from, children }: { readonly exam: CourseExam; readonly ids: readonly string[]; readonly from: string | undefined; readonly children: ReactNode }): ReactNode {
  const copy = useCourseText()
  const locale = useLocale()
  const { busy } = useCourse()
  const root = useRef<HTMLLIElement | null>(null)
  useEffect(() => { root.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' }) }, [])
  const topics = pilesOf({ ...exam, picked: undefined }).map(({ topic }) => topic)
  return (
    <li ref={root} className="dt2-spread" data-dt2-spread={from ?? 'loose'}>
      <header>{children}<button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={copy.closePile} title={copy.closePile} onClick={() => openPile(null)}><Icon name="close" size={16} /></button></header>
      <ul>
        {ids.flatMap((id) => {
          const found = questionOf(exam, id)
          if (!found) return []
          const { paper, question } = found
          return (
            <li key={id} data-dt2-clip={id}>
              <div className="dt2-snip"><Clip book={paper.book} cuts={question.cuts} start={question.start} say={`${questionName(exam, id, locale)}：${question.start}`} /></div>
              <p>
                <b>{questionName(exam, id, locale)}</b>{question.marks !== undefined && <span>{copy.oneMark(question.marks)}</span>}
                <select aria-label={`${from === undefined ? copy.putIn : copy.misplaced}：${questionNo(id, question.no, locale)}`} value="" disabled={busy} onChange={({ target }) => { if (target.value) void moveQuestion(id, from, target.value === 'none' ? undefined : target.value) }}>
                  <option value="">{from === undefined ? copy.putIn : copy.misplaced}</option>
                  {topics.filter((topic) => topic.id !== from && !topic.questions.includes(id)).map((topic) => <option key={topic.id} value={topic.id}>{plainMath(topic.name)}</option>)}
                  <option value="none">{copy.noQuestion}</option>
                </select>
              </p>
            </li>
          )
        })}
      </ul>
    </li>
  )
}

export function Piles({ view }: { readonly view: CourseView }): ReactNode {
  const copy = useCourseText()
  const locale = useLocale()
  const { reply, busy, error, pile: open, chosen } = useCourse()
  const { exam, books = [], plan } = view.course
  if (!exam) return null
  const piles = pilesOf(exam)
  const ids = piles.map(({ topic }) => topic.id)
  const settled = piles.filter(({ picked }) => picked).map(({ topic }) => topic.id)
  const mine = new Set((chosen ?? settled).filter((id) => ids.includes(id)))
  const changed = plan !== undefined && ids.some((id) => mine.has(id) !== settled.includes(id))
  const running = reply?.tutorRunning === true
  const [loose, aside] = [looseOf(exam).map(({ id }) => id), exam.aside ?? []]
  const total = exam.papers.reduce((sum, { questions }) => sum + questions.length, 0) - aside.length
  const most = Math.max(1, ...piles.map(({ times }) => times))
  const often = piles.filter(({ times }) => times > 1).map(({ topic }) => topic.id)
  const count = new Set(piles.filter(({ topic }) => mine.has(topic.id)).flatMap(({ topic }) => topic.questions)).size

  const pileOf = (pile: Pile): ReactNode => {
    const { topic, papers, marks } = pile
    const on = mine.has(topic.id)
    return (
      <li key={topic.id} className="dt2-pile" data-dt2-pile={topic.id} data-times={pile.times} data-on={on} data-open={open === topic.id ? '' : undefined}>
        <button type="button" className="dt2-pile-open" aria-expanded={open === topic.id} aria-label={copy.openPile(plainMath(topic.name))} onClick={() => openPile(open === topic.id ? null : topic.id)}><Stack exam={exam} pile={pile} most={most} /></button>
        <b className="dt2-pile-name"><span><Line text={topic.name} /></span></b>
        <small>{copy.inPapers(papers.length, exam.papers.length) !== '' && <span>{copy.inPapers(papers.length, exam.papers.length)}</span>}{marks !== undefined && <span>{copy.marks(marks)}</span>}</small>
        <label className="dt2-pile-take"><input type="checkbox" checked={on} disabled={busy} onChange={() => choosePiles(on ? [...mine].filter((id) => id !== topic.id) : [...mine, topic.id])} /><i aria-hidden="true">{on && <Icon name="check" size={13} />}</i>{on ? copy.take : copy.skip}</label>
      </li>
    )
  }
  const spreadOf = ({ topic }: Pile): ReactNode => {
    const book = topic.pages && books.find(({ id }) => id === topic.pages!.book)
    return (
      <Spread key={`${topic.id}-open`} exam={exam} ids={topic.questions} from={topic.id}>
        <div>
          <h2><Line text={topic.name} /></h2>
          <p className="dt2-in-papers">{exam.papers.map((paper) => { const own = topic.questions.filter((id) => paper.questions.some((one) => one.id === id)).length; return <span key={paper.key} data-on={own > 0}>{paperName(exam, paper, locale)}{own > 1 && ` ×${own}`}</span> })}</p>
          {book && topic.pages && <p className="dt2-lesson-book"><Icon name="book" size={16} />{copy.inBook}{locale === 'zh' ? `《${shortName(book.name)}》` : ` ${shortName(book.name)}, `}{pageName(book, topic.pages.from, topic.pages.to, locale)}</p>}
        </div>
      </Spread>
    )
  }
  return (
    <div className="dt2-piles" data-dt2-course="piles">
      <header className="dt2-piles-head">
        <TutorFace size={44} mood={running ? 'think' : 'talk'} />
        <div><h1>{copy.pilesTitle(piles.length)}</h1><p className="dt2-muted">{copy.pilesSay(exam.papers.length, total)}</p></div>
        <div className="dt2-row">
          {often.length > 0 && often.length < ids.length && <button type="button" className="dt2-btn" data-dt2-action="keep-often" aria-pressed={often.length === mine.size && often.every((id) => mine.has(id))} onClick={() => choosePiles(often)}>{copy.keepOften}</button>}
          {mine.size < ids.length && <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-action="keep-all" onClick={() => choosePiles(ids)}>{copy.keepAll}</button>}
        </div>
      </header>
      <ol className="dt2-desk">{piles.flatMap((pile) => [pileOf(pile), ...(open === pile.topic.id ? [spreadOf(pile)] : [])])}</ol>
      {[['loose', loose, copy.loose, copy.looseHint] as const, ['aside', aside, copy.aside, copy.asideHint] as const].map(([key, own, name, hint]) => own.length > 0 && (open === key
        ? <ul key={key} className="dt2-desk"><Spread exam={exam} ids={own} from={undefined}><div><h2>{name(own.length)}</h2><p className="dt2-muted">{hint}</p></div></Spread></ul>
        : <button key={key} type="button" className="dt2-btn-link dt2-piles-rest" data-dt2-rest={key} onClick={() => openPile(key)}>{name(own.length)}</button>))}
      <footer className="dt2-route-foot dt2-route-foot-draft">
        {error && <p className="dt2-error" role="alert">{error === 'conflict' ? copy.conflict : copy.failed}</p>}
        {/* 摊开着看题的时候收起来，别挡着题 */}
        {!open && <p className="dt2-muted">{copy.counted}</p>}
        {!plan && !open && <AnswerRow placeholder={copy.resort} send={copy.askChangeSend} maxLength={300} disabled={busy || running} onSend={async (text) => { await askSort(text) }} />}
        <div className="dt2-row">
          <span className="dt2-muted" role="status">{mine.size === 0 ? copy.pickOne : copy.chosenPiles(mine.size, count)}</span>
          {plan && <button type="button" className="dt2-btn dt2-btn-lg" onClick={showRoute}>{copy.back}</button>}
          {(!plan || changed) && <button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" data-dt2-action="pick-piles" disabled={busy || running || mine.size === 0} onClick={() => { void sendPiles([...mine]) }}>{plan ? copy.replanPiles : copy.planPiles(mine.size)}</button>}
        </div>
      </footer>
    </div>
  )
}
