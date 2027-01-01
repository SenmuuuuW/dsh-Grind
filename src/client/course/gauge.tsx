/**
 * 复习之前看看忘了多少：每一块问一道，只问第一步；答完分成三堆，学习者自己挪，点头了才排课。
 *
 * 速通的不分三堆，只分「这次过」和「先放下」，照先后排好；没学过的人一道都不问，直接看这张单子。
 * 答的时候不说对错：这不是考试，说了就成了做题。想知道当时选得对不对，在结果里点开那一张看。
 */
import type { CSSProperties, ReactNode } from 'react'
import { useState } from 'react'

import { blocksOf, marksPrinted, minutesOf, nextBlock, placed, unreached } from '../../model/course/gauge.js'
import type { Block, Heap, Placed } from '../../model/course/gauge.js'
import { isSprint, sprintMinutes, walkTime } from '../../model/course/sprint.js'
import { isNewcomer } from '../../model/course/types.js'
import type { CourseView } from '../../model/course/types.js'
import { Choice } from '../ui/answer.js'
import { TutorFace, TutorFigure } from '../ui/tutor.js'
import { Line, Roomy, Words } from '../ui/words.js'
import { useGaugeText } from './gauge-text.js'
import { useChoiceKeys, Waiting } from './parts.js'
import { answerBlock, moveBlock, settleGauge, skipGauge, useCourse } from './state.js'
import { lengthText, useCourseText } from './text.js'
import { Icon } from '../ui/icons.js'

function Question({ block, at, total, passed, onBack, onDone }: { readonly block: Block; readonly at: number; readonly total: number; readonly passed: readonly string[]; readonly onBack: (() => void) | undefined; readonly onDone: () => void }): ReactNode {
  const copy = useGaugeText()
  const course = useCourseText()
  const { busy, error } = useCourse()
  const [picked, setPicked] = useState<number | null>(null)
  const count = block.options.length
  /** 回头改的时候，先标出上次选的。 */
  const before = block.said === null ? count : block.said
  const locked = busy || (picked !== null && error === null)
  const pick = (index: number): void => {
    setPicked(index)
    // 停一下，让人看清楚自己选了哪个
    setTimeout(() => { void answerBlock(block.id, index === count ? null : index).then((sent) => { if (sent) onDone() }) }, 180)
  }
  useChoiceKeys(count + 1, !locked, pick)
  return (
    <div className="dt2-grill-card" data-dt2-block={block.id}>
      <div className="dt2-grill-top">
        <span className="dt2-grill-dots" aria-hidden="true">{Array.from({ length: total }, (_, i) => <i key={i} data-on={i <= at ? '' : undefined} />)}</span>
        <span>{copy.counter(at + 1, total)}</span>
      </div>
      {passed.length > 0 && <p className="dt2-muted" role="status" data-dt2-passed="">{copy.passed(passed)}</p>}
      <Roomy><h2 className="dt2-grill-q"><em><Line text={block.name} /></em><Words text={block.question} /></h2>
      <div className="dt2-grill-options" data-dt2-cannot={count}>
        {[...block.options, copy.cannot].map((option, i) => <Choice key={i} index={i} chosen={(picked ?? before) === i} disabled={locked} onPick={() => pick(i)}><Line text={option} /></Choice>)}
      </div></Roomy>
      <div className="dt2-grill-foot">
        {onBack && <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-action="previous" disabled={busy} onClick={onBack}><Icon name="back" size={16} />{copy.previous}</button>}
        <button type="button" className="dt2-btn dt2-btn-quiet" title={copy.skipHint} data-dt2-action="skip-gauge" disabled={locked} onClick={() => { void skipGauge() }}>{at === 0 ? copy.skipAll : copy.skipRest}</button>
      </div>
      {error && <p className="dt2-error" role="alert">{course.failed}</p>}
    </div>
  )
}

/** 手放的纸条，不会对得整整齐齐。同一张每次都歪成一样。 */
const lean = (at: number): CSSProperties => ({ rotate: `${(((at * 37) % 11) - 5) * 0.22}deg` })

function Slip({ one, at, open, onOpen, sprint = false, fresh = false }: { readonly one: Placed; readonly at: number; readonly open: boolean; readonly onOpen: () => void; readonly sprint?: boolean; readonly fresh?: boolean }): ReactNode {
  const copy = useGaugeText()
  const course = useCourseText()
  const { busy } = useCourse()
  const { block, heap, guessed, marks, minutes, later } = one
  const { said, right, options, why, question, topic } = block
  const mixed = typeof said === 'number' && said !== right
  const targets = (fresh ? ['out'] as const : ['kept', 'rusty', 'lost', 'out'] as const).filter((to) => to !== heap && !(to === 'out' && topic))
  // 没学过的，每一块都一样，不用再说是哪一堆
  const facts = !sprint || heap === 'out' ? [] : [...(fresh ? [] : [copy.heaps[heap]]), ...(marks === undefined ? [] : [copy.marks(marks)]), copy.takes(course.minutes(minutes))]
  return (
    <li className="dt2-strip" data-dt2-strip={block.id} data-open={open ? '' : undefined} data-heap={!sprint ? undefined : fresh ? 'fresh' : heap} style={open ? undefined : lean(at)}>
      <button type="button" className="dt2-strip-open" aria-expanded={open} onClick={onOpen}><b><Line text={block.name} /></b>{facts.length > 0 && <small>{facts.join(' · ')}</small>}<Icon name="forward" size={16} /></button>
      {open && (
        <div className="dt2-strip-body">
          <Roomy><div className="dt2-strip-q"><Words text={question} /></div>
          <dl>
            {(mixed || said === null || (said === undefined && !fresh)) && <div data-mixed={mixed ? '' : undefined}><dt>{copy.yours}</dt><dd>{mixed ? <Line text={options[said]!} /> : said === null ? copy.unsure : guessed ? copy.notAsked : copy.notAnswered}</dd></div>}
            <div><dt>{copy.right}</dt><dd><strong><Line text={options[right]!} /></strong></dd></div>
          </dl>
          <p className="dt2-muted"><Line text={why} /></p></Roomy>
          <div className="dt2-strip-move"><span>{copy.moveTo}</span>{sprint && heap !== 'out' && <button type="button" className="dt2-chip" data-dt2-move={later ? 'in' : 'later'} disabled={busy} onClick={() => { void moveBlock(block.id, later ? 'in' : 'later') }}>{later ? copy.now : copy.later}</button>}
            {targets.map((to) => <button key={to} type="button" className="dt2-chip" data-dt2-move={to} disabled={busy} onClick={() => { void moveBlock(block.id, to) }}>{copy.heaps[to]}</button>)}</div>
        </div>
      )}
    </li>
  )
}

function Result({ view }: { readonly view: CourseView }): ReactNode {
  const copy = useGaugeText()
  const course = useCourseText()
  const { busy, error } = useCourse()
  const [open, setOpen] = useState<string | null>(null)
  const [more, setMore] = useState('')
  const list = placed(view.course)
  const [sprint, fresh] = [isSprint(view.course), isNewcomer(view.course)]
  const has = sprintMinutes(view.course)
  const hours = has === undefined ? undefined : lengthText(course, has)
  const now = list.filter(({ heap, later }) => heap !== 'out' && !later)
  const facts = [copy.time(lengthText(course, minutesOf(list))), ...(has === undefined ? [] : [minutesOf(list) <= walkTime(has) ? copy.spare : minutesOf(list) <= has ? copy.full : copy.tight(hours!)])]
  const slip = (one: Placed): ReactNode => <Slip key={one.block.id} one={one} at={list.indexOf(one)} sprint={sprint} fresh={fresh} open={open === one.block.id} onOpen={() => setOpen(open === one.block.id ? null : one.block.id)} />
  /** 速通的两栏：这次过的照先后往下排，先放下的在旁边。没有的那一栏不占地方。 */
  const rows = [
    { id: 'now', name: copy.now, hint: undefined, own: now }, { id: 'later', name: copy.later, hint: copy.laterHint, own: list.filter(({ later }) => later) }, { id: 'out', name: copy.heaps.out, hint: undefined, own: list.filter(({ heap }) => heap === 'out') },
  ].filter(({ id, own }) => id === 'now' || own.length > 0)
  const heaps: readonly Heap[] = ['kept', 'rusty', 'lost', ...(list.some(({ heap }) => heap === 'out') ? ['out' as const] : [])]
  return (
    <div className="dt2-gauge" data-dt2-course="gauge-result">
      <header className="dt2-gauge-head">
        <TutorFace size={44} mood="talk" />
        <div><h1>{!sprint ? copy.resultTitle(list.length) : hours === undefined ? copy.sprintNoHours : (now.length === list.length ? copy.sprintAll : copy.sprintTitle)(hours, now.length)}</h1><p className="dt2-muted">{sprint ? copy.sprintHint(marksPrinted(view.course)) : copy.resultHint}</p></div>
      </header>
      <div className="dt2-gauge-heaps" data-sprint={sprint ? '' : undefined}>
        {sprint ? rows.map(({ id, name, hint, own }) => (
          <section key={id} data-dt2-row={id} data-count={own.length}>
            <h2>{name}<b>{own.length}</b></h2>
            {hint && <p className="dt2-muted">{hint}</p>}
            {id === 'now' ? <ol>{own.map(slip)}</ol> : <ul>{own.map(slip)}</ul>}
          </section>
        )) : heaps.map((heap) => {
          const own = list.filter((one) => one.heap === heap)
          return (
            <section key={heap} data-dt2-heap={heap} data-count={own.length}>
              <h2>{copy.heaps[heap]}<b>{own.length}</b></h2>
              <p className="dt2-muted">{copy.how[heap]}</p>
              {own.length === 0 ? <p className="dt2-gauge-none">{copy.none}</p>
                : <ul>{own.map(slip)}</ul>}
            </section>
          )
        })}
      </div>
      <footer className="dt2-gauge-foot">
        {error && <p className="dt2-error" role="alert">{error === 'conflict' ? course.conflict : course.failed}</p>}
        <input className="dt2-input" aria-label={copy.more} placeholder={copy.more} maxLength={300} value={more} onChange={({ target }) => setMore(target.value)} />
        <span className="dt2-muted" role="status">{facts.join(view.course.locale === 'zh' ? '，' : ', ')}</span>
        <button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" data-dt2-action="settle-gauge" disabled={busy || now.length === 0} onClick={() => { void settleGauge(more.trim()) }}>{copy.settle}</button>
      </footer>
    </div>
  )
}

export function Gauge({ view, onChat }: { readonly view: CourseView; readonly onChat: (() => void) | undefined }): ReactNode {
  const copy = useGaugeText()
  const course = useCourseText()
  /** 正回头改哪一块。改完了就回到没答的地方。 */
  const [back, setBack] = useState<string | null>(null)
  if (!view.course.gauge) {
    const listing = isNewcomer(view.course)
    return <Waiting topic={view.course.topic} say={listing ? copy.listing : copy.writing} {...(listing ? copy.listingHint : copy.writingHint)} onChat={onChat} />
  }
  const blocks = blocksOf(view.course)
  const now = blocks.find(({ id }) => id === back) ?? nextBlock(view.course)
  if (!now) return <Result view={view} />
  const at = blocks.indexOf(now)
  const missed = unreached(blocks)
  const last = blocks.slice(0, at).findLast(({ said }) => said !== undefined)
  const passed = blocks.slice(last ? blocks.indexOf(last) + 1 : 0, at).filter(({ id }) => missed.has(id)).map(({ name }) => name.replace(/\s*[（(][^（）()]*[）)]$/, ''))
  return (
    <div className="dt2-grill" data-dt2-course="gauge">
      <TutorFigure />
      <div className="dt2-grill-main">
        <div className="dt2-grill-say">
          <TutorFace size={34} />
          <div><p>{copy.title}</p><p className="dt2-muted"><Line text={at === 0 ? copy.hint : course.setupTopic(view.course.topic)} /></p></div>
        </div>
        <Question key={now.id} block={now} at={at} total={blocks.length} passed={passed} onBack={last && (() => setBack(last.id))} onDone={() => setBack(null)} />
      </div>
    </div>
  )
}
