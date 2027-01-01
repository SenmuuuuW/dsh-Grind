/** 正在讲的那一块：开口讲，说的话一段段变成字；不方便出声就打字。两样随时能换。 */
import type { KeyboardEvent, ReactNode } from 'react'
import { useEffect, useRef } from 'react'

import { hardIn, piecesOf, TELL_LENGTH, TELL_LINES } from '../../../model/lecture/retell.js'
import type { Piece } from '../../../model/lecture/retell.js'
import { Icon } from '../../ui/icons.js'
import { useSymbols } from '../../ui/symbol-pad.js'
import { Line } from '../../ui/words.js'
import { useText } from '../text.js'
import type { RetellSide } from './retell-state.js'
import { Head, Said } from './told.js'

/** 指着的那一处。板书挡着的时候，不把挡住的字写在这里。 */
function Pointing({ side, desk, hint }: { readonly side: RetellSide; readonly desk: boolean; readonly hint?: string }): ReactNode {
  const copy = useText()
  const { draft: { spot }, covered } = side
  if (!spot) return hint ? <span className="dt2-wb-muted">{hint}</span> : null
  const hidden = covered && !desk && /^[um]/.test(spot.circled.spots[0] ?? '')
  return <span className="dt2-wb-caught" data-dt2-wb-caught="">{copy.tellAt} <Line text={hidden ? copy.tellHidden : spot.circled.words} /><button type="button" aria-label={copy.tellUnpoint} title={copy.tellUnpoint} onClick={side.unpoint}><Icon name="close" size={12} /></button></span>
}

/** 再讲一遍时要留意的：上次没讲清的、换个说法的词、顺便说说的。 */
function Todo({ side }: { readonly side: RetellSide }): ReactNode {
  const copy = useText()
  const { last, gaps, covered, lines, draft } = side
  const hard = last?.back.hard ?? []
  // 没讲对的几句划着；其实是怎样，点了「看一眼」才摆出来
  const left = gaps.filter(({ heard }) => heard === 'missed' || !covered || last?.lines.some(({ spoken }) => spoken))
  const used = new Set([...lines.filter((_, i) => i !== draft.at).map((line) => line.text), draft.text].flatMap((one) => hardIn(one, hard)))
  if (!last || (left.length === 0 && hard.length === 0 && !last.back.why)) return null
  return (
    <ul className="dt2-wb-todo" aria-label={copy.tellTodo}>
      {left.map(({ id, heard, what, note }) => <li key={id} data-kind={heard}>{heard === 'missed' ? <b>{copy.tellAlso}「<Line text={what} />」</b> : <span>{copy.tellWas}<s><Line text={what} /></s></span>}{!covered && <Line text={note} />}</li>)}
      {hard.map((word) => <li key={word} data-kind="hard" data-used={used.has(word) ? '' : undefined}><Icon name={used.has(word) ? 'alert' : 'check'} size={13} /><Line text={copy.tellAvoid(word)} /></li>)}
      {last.back.why && <li data-kind="why"><Line text={copy.tellWhy(last.back.why)} /></li>}
    </ul>
  )
}

function Lines({ side }: { readonly side: RetellSide }): ReactNode {
  const copy = useText()
  const { lines, draft, busy, last, talk } = side
  const list = useRef<HTMLOListElement | null>(null)
  const writing = talk.pending > 0 && talk.trouble === null
  // 新写下来的那一段总看得见
  const end = lines.at(-1)?.text
  useEffect(() => { if (draft.at === undefined) list.current?.scrollTo({ top: list.current.scrollHeight }) }, [end, lines.length, writing])
  const marks = (i: number): readonly Piece[] => {
    const same = last?.lines.findIndex((line) => line.text === lines[i]!.text) ?? -1
    return same < 0 ? [{ text: lines[i]!.text }] : piecesOf(lines[i]!.text, last!.back.marks.filter(({ line }) => line === same + 1))
  }
  if (lines.length === 0 && !writing) return null
  return (
    <ol ref={list} className="dt2-wb-told" data-dt2-wb-told={lines.length}>
      {lines.map((line, i) => (
        <li key={i} data-now={draft.at === i ? '' : undefined}>
          <button type="button" title={copy.tellChange} disabled={busy} data-dt2-wb-act="tell-change" onClick={() => side.change(i)}><Said pieces={marks(i)} /></button>
          <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" aria-label={copy.tellDrop} title={copy.tellDrop} disabled={busy} onClick={() => side.drop(i)}><Icon name="close" size={14} /></button>
        </li>
      ))}
      {writing && <li className="dt2-wb-writing" data-dt2-wb-writing=""><span>{copy.talkWriting}</span></li>}
    </ol>
  )
}

function Typing({ side, desk }: { readonly side: RetellSide; readonly desk: boolean }): ReactNode {
  const copy = useText()
  const input = useRef<HTMLTextAreaElement | null>(null)
  const { lines, draft, busy, talk } = side
  const text = draft.text.trim()
  const editing = draft.at !== undefined
  const signs = useSymbols(input, { on: true, text: draft.text, off: busy })
  const label = copy.tellPlaceholder((draft.at ?? lines.length) + 1)
  // 指好了就能接着打字
  useEffect(() => { if (draft.spot || editing) input.current?.focus({ preventScroll: true }) }, [draft.spot, draft.at])
  const onKeyDown = (event: KeyboardEvent): void => {
    if (signs.onKeyDown(event) || event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing || event.keyCode === 229) return
    event.preventDefault()
    if (text && !busy) side.add()
  }
  return (
    <form className="dt2-answer-row dt2-wb-tell-row" onSubmit={(event) => { event.preventDefault(); if (text && !busy) side.add() }}>
      <span className="dt2-wb-tell-in">
        <Pointing side={side} desk={desk} />
        <textarea ref={input} {...signs.box} className="dt2-answer-text" name="tell" rows={1} value={draft.text} maxLength={TELL_LENGTH} readOnly={busy} placeholder={label} aria-label={label} onChange={(event) => side.write(event.target.value)} onKeyDown={onKeyDown} />
      </span>
      {signs.node}
      {talk.ear && !editing && <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-wb-act="talk-back" aria-label={copy.talkStart} title={copy.talkStart} disabled={busy} onClick={() => side.type(false)}><Icon name="mic" /></button>}
      <button type="submit" className="dt2-btn dt2-btn-icon" data-dt2-wb-act="tell-add" aria-label={editing ? copy.tellEdit : copy.tellAdd} title={editing ? copy.tellEdit : copy.tellAdd} disabled={busy || !text}><Icon name={editing ? 'check' : 'plus'} /></button>
    </form>
  )
}

/** 还没开始：怎么讲由学习者挑。说的话交给谁变成字，点之前就写明白。 */
function Choose({ side }: { readonly side: RetellSide }): ReactNode {
  const copy = useText()
  const { talk, reuse } = side
  const ear = talk.ear!
  const others = talk.offer!.ears.filter(({ kind }) => kind !== ear.kind)
  return (
    <div className="dt2-wb-choose" data-dt2-wb-choose={ear.kind}>
      <div className="dt2-row">
        <button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" data-dt2-wb-act="talk-open" disabled={talk.state === 'opening'} onClick={talk.open}><Icon name="mic" />{talk.state === 'opening' ? copy.talkOpening : copy.talkStart}</button>
        <button type="button" className="dt2-btn dt2-btn-lg" data-dt2-wb-act="talk-type" onClick={() => side.type(true)}><Icon name="keys" />{copy.talkType}</button>
      </div>
      <small>{copy.talkNotes[ear.kind]}{others.map(({ kind }) => <button key={kind} type="button" className="dt2-btn-link" data-dt2-wb-act={`talk-by-${kind}`} onClick={() => talk.choose(kind)}>{copy.talkOther[kind]}</button>)}</small>
      {reuse && <button type="button" className="dt2-btn-link" data-dt2-wb-act="tell-reuse" onClick={reuse}>{copy.tellReuse}</button>}
    </div>
  )
}

/** 正在开口讲，或者歇着。话筒外面那一圈跟着声音大小动，看得出它真的在听。 */
function Speaking({ side, desk, full }: { readonly side: RetellSide; readonly desk: boolean; readonly full: boolean }): ReactNode {
  const copy = useText()
  const { talk, busy } = side
  const on = talk.state === 'on'
  const label = on ? copy.talkPause : copy.talkGo
  return (
    <div className="dt2-wb-talk" data-dt2-wb-talk={talk.state} data-speaking={talk.speaking ? '' : undefined}>
      <button type="button" className="dt2-wb-mic" ref={(el) => { talk.meter.current = el }} data-dt2-wb-act={on ? 'talk-pause' : 'talk-open'} aria-pressed={on} aria-label={label} title={label} disabled={busy || talk.state === 'opening' || (full && !on)} onClick={() => { if (on) void talk.stop(); else talk.open() }}><Icon name={on ? 'pause' : 'mic'} size={24} /></button>
      <div>
        <Pointing side={side} desk={desk} hint={copy.talkPoint} />
        <small className="dt2-wb-muted">{side.lines.length > 0 ? copy.talkFix : talk.ear && copy.talkNotes[talk.ear.kind]}</small>
      </div>
      <button type="button" className="dt2-btn dt2-btn-quiet dt2-btn-icon" data-dt2-wb-act="talk-type" aria-label={copy.talkType} title={copy.talkType} disabled={busy} onClick={() => side.type(true)}><Icon name="keys" /></button>
    </div>
  )
}

export function Tell({ side, desk }: { readonly side: RetellSide; readonly desk: boolean }): ReactNode {
  const copy = useText()
  const { lines, draft, missed, covered, busy, last, talk, typing } = side
  const text = draft.text.trim()
  const full = draft.at === undefined && lines.length >= TELL_LINES
  const again = hardIn(typing ? draft.text : lines.at(-1)?.text ?? '', last?.back.hard ?? [])[0]
  // 还没问到能不能听时先空着，不闪一下又换样子
  const known = talk.offer !== null
  const speak = known && !typing && talk.ear !== undefined
  const fresh = speak && lines.length === 0 && talk.pending === 0 && (talk.state === 'off' || talk.state === 'opening')
  const lack = known && talk.ear === undefined ? talk.offer!.lack : undefined
  const pictures = desk && covered
  const caption = (): string => {
    if (missed) return copy.tellMissed
    if (full) return copy.tellFull
    if (again) return copy.tellUsed(again)
    if (!speak) return last ? copy.tellAgain : lines.length > 0 ? copy.tellMore : copy.tellHow
    if (talk.unheard) return copy.talkUnheard
    if (talk.state === 'on') return talk.stuck ? (lines.length > 0 ? copy.talkStuck : copy.talkStuckFirst) : lines.length > 0 ? copy.talkMore : copy.talkOn
    return lines.length > 0 ? copy.talkRest : last ? copy.tellAgainAloud : pictures ? copy.talkHow : copy.talkHowPlain
  }
  const peek = desk ? [copy.deskPeek, copy.deskCover, copy.deskHint] as const : [copy.peek, copy.cover, copy.covered] as const
  const skip = talk.trouble !== null && talk.pending > 0
  return (
    <>
      <Head side={side} mood="calm">{caption()}</Head>
      <Todo side={side} />
      <Lines side={side} />
      {talk.trouble && (
        <p className="dt2-wb-trouble" role="alert" data-dt2-wb-trouble={talk.trouble}>
          {copy.talkTrouble[talk.trouble]}{talk.pending > 0 && ` ${copy.talkKept(talk.pending)}`}
          {talk.pending > 0 && <button type="button" className="dt2-btn-link" data-dt2-wb-act="talk-retry" onClick={talk.retry}>{copy.talkRetry}</button>}
        </p>
      )}
      {lack && lines.length === 0 && <p className="dt2-wb-muted dt2-wb-lack-note">{copy.talkLack[lack]}</p>}
      {!known ? <div className="dt2-wb-choose" aria-busy="true" /> : fresh ? <Choose side={side} /> : speak ? <Speaking side={side} desk={pictures} full={full} /> : !full && <Typing side={side} desk={pictures} />}
      <div className="dt2-wb-tell-bar">
        <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-wb-act="peek" aria-pressed={!covered} title={covered ? peek[2] : undefined} onClick={side.peek}><Icon name={covered ? (desk ? 'board' : 'eye') : 'hide'} size={16} />{covered ? peek[0] : peek[1]}</button>
        <button type="button" className="dt2-btn dt2-btn-quiet" data-dt2-wb-act="tell-quit" onClick={side.close}>{copy.tellQuit}</button>
        {!fresh && <button type="button" className="dt2-btn dt2-btn-accent" data-dt2-wb-act="tell-finish" disabled={busy || (lines.length === 0 && !text && talk.state === 'off')} onClick={side.finish}>{skip ? copy.talkSkip : copy.tellFinish}</button>}
      </div>
    </>
  )
}
