/** 一个会话的白板：读数据、管播放器和声音，把开课表单、白板和控制条拼起来。 */
import type { FormEvent, KeyboardEvent, ReactNode } from 'react'
import { useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'

import { verdictText } from '../../../model/lecture/guess.js'
import { needsRedraw } from '../../../model/lecture/seen.js'
import { pending } from '../../../model/lecture/pending.js'
import { pausesOf } from '../../../model/lecture/pauses.js'
import type { AskFollowMove, Circled, Revise } from '../../../model/lecture/types.js'
import type { LectureApi, StateReply } from '../api.js'
import { useClock } from '../clock.js'
import { deskOf } from '../desk.js'
import { foldBoard } from '../fold.js'
import { LecturePlayer } from '../player.js'
import { setBoardPrefs, useBoardPrefs } from '../prefs.js'
import { useLocale, useText } from '../text.js'
import { wakeVoice, warmVoices } from '../voice.js'
import { Icon } from '../../ui/icons.js'
import { visibleTrial } from '../experiment/frame.js'
import { Board } from './board.js'
import { Controls } from './controls.js'
import { useEfforts } from './effort.js'
import type { ControlsProps, QuestionState } from './controls.js'
import type { EndProps } from './hero.js'
import { ringsOf } from './pen.js'
import { writtenOn } from '../../write/from-board.js'
import type { Written } from '../../write/from-board.js'
import type { Picked } from './pen.js'
import { useJots } from '../jot/state.js'
import { useKeys } from './keys.js'
import { QuoteButton } from './quote.js'
import type { Quoted } from './quote.js'
import { RetellDock } from './retell.js'
import { useRetell } from './retell-state.js'
import { ListenPick } from './listen.js'
import type { Listening } from './listen.js'
import { VoicePick } from './voices.js'
import { useStageVoice } from './stage-voice.js'
import { VoiceSettingsDialog } from '../../tts/dialog.js'
import { Preparing } from './waiting.js'
import { Hero, Opening } from '../../ui/hero.js'
import { SymbolTopic } from '../../ui/symbol-pad.js'

interface Prefill { readonly topic: string; readonly background: string }

function StartForm({ prefill, starting, onStart }: { readonly prefill: Prefill | undefined; readonly starting: boolean; readonly onStart: (topic: string, background: string) => Promise<void> }): ReactNode {
  const copy = useText()
  const [topic, setTopic] = useState(prefill?.topic ?? '')
  const [background, setBackground] = useState(prefill?.background ?? '')
  const [sending, setBusy] = useState(false)
  const busy = sending || starting
  const submit = async (event: FormEvent): Promise<void> => {
    event.preventDefault()
    if (!topic.trim() || busy) return
    setBusy(true)
    try { await onStart(topic.trim(), background.trim()) } finally { setBusy(false) }
  }
  return (
    <Hero topic={topic} title={copy.startTitle} say={copy.startHint}>
      <form className="dt2-wb-start" data-dt2-wb-start="" onSubmit={(event) => { void submit(event) }}>
        <label className="dt2-wb-field">{copy.topic}<input className="dt2-input" name="topic" value={topic} maxLength={300} placeholder={copy.topicPlaceholder} onChange={(event) => setTopic(event.target.value)} /></label>
        <label className="dt2-wb-field">{copy.background}<input className="dt2-input" name="background" value={background} maxLength={500} placeholder={copy.backgroundPlaceholder} onChange={(event) => setBackground(event.target.value)} /></label>
        <button type="submit" className="dt2-btn dt2-btn-accent dt2-btn-lg" disabled={busy || !topic.trim()}>{busy ? copy.starting : copy.start}</button>
      </form>
    </Hero>
  )
}

export interface StageProps {
  readonly api: LectureApi
  /** 宿主推来的数字，变了就说明对话有动静，重新读一次。 */
  readonly signal?: number | undefined
  /** 这个主题已经做过复习考试时，开课表单先填好它的主题和背景。 */
  readonly prefill?: Prefill | undefined
  readonly onStarted?: () => void
  /** 讲完以后去复习考试，或者回主页。 */
  readonly onReview?: () => void
  readonly onHome?: () => void
  /** 外面已经替学习者点了开始，正在等结果；没成功时 `startFailed`。 */
  readonly starting?: boolean
  readonly startFailed?: boolean
  readonly onChat?: (() => void) | undefined
  /** 等备课时可以去看试听课。 */
  readonly onSample?: (() => void) | undefined
  /** 一门课里的一节：讲完时的说法，还有讲完了告诉外面一声。 */
  readonly end?: EndProps['end']
  readonly check?: EndProps['check']
  readonly onFinished?: () => void
  /** 打开时先翻到这一段看，不改讲到哪了。 */
  readonly look?: string | null
  /** 从别处带来的一个问题，打开白板就替学习者举手问出去。 */
  readonly ask?: string | null
  /** 这个问题是请导师补讲第几个知识点。 */
  readonly askPoint?: number | null
  readonly onAsked?: () => void
  /** 这就是试听课：打开就讲，讲到 `hints` 那两步时亮一下说到的按钮，讲完只有一个去处。 */
  readonly sample?: { readonly hints: { readonly circle: string; readonly hand: string }; readonly from: 'home' | 'study' }
  /** 讲完能存成文件发给别人。这是后台认的编号。 */
  readonly shareKey?: string | undefined
  /** 设置面板里多加的一块。 */
  readonly tune?: ControlsProps['tune']
  /** 控制条上面多加的一排话。 */
  readonly quick?: ControlsProps['quick']
  /** 一门课里选的学法。自己讲一遍的，讲完时先请人来讲。 */
  readonly learn?: string | undefined
  /** 排课时说好这一节要学的几点，课后笔记里用。 */
  readonly points?: readonly string[] | undefined
  /** 这一节要弄清的那个问题。等导师备课时先摆出来。 */
  readonly puzzle?: string | undefined
  /** 这就是存下来的那个文件：没有导师在，不能举手，也不找图。 */
  readonly shared?: boolean
  /** 重讲以前的那一遍：只能回看。 */
  readonly past?: boolean
}

export function Stage({ api, signal, prefill, onStarted, onReview, onHome, starting = false, startFailed = false, onChat, onSample, end, check, onFinished, look = null, ask = null, askPoint = null, onAsked, sample, shareKey, tune, quick, learn, points, puzzle, shared = false, past = false }: StageProps): ReactNode {
  const still = shared || past
  const copy = useText()
  const locale = useLocale()
  const [reply, setReply] = useState<StateReply | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [picking, setPicking] = useState(false)
  const [question, setQuestion] = useState<QuestionState>('typing')
  /** 手里拿着笔，和刚圈住的那一处。`missed`：刚才那一笔什么都没圈到。 */
  const [pen, setPen] = useState(false)
  const [picked, setPicked] = useState<Picked | null>(null)
  const [missed, setMissed] = useState(false)
  /** 选中的不在板书上（标题、导师正在说的话），描不了圈，只引用这几个字。 */
  const [quoted, setQuoted] = useState<string | null>(null)
  /** 学习者写在板上、拿来问的字。 */
  const [written, setWritten] = useState<Written | null>(null)
  const root = useRef<HTMLDivElement | null>(null)
  const subject = useContext(SymbolTopic)
  const jots = useJots(api.jots, !still)
  const voiceFailed = useRef<() => void>(() => undefined)
  const { voice: choice, trying, sound: aloud, read: reading, pace, rate: speed } = useBoardPrefs()
  const sound = aloud && !reading
  /** 这堂课用哪种语言讲。界面换了语言，导师说的话还是原来的。 */
  const spoken = useRef(locale)
  const tickets = useRef({ next: 0, applied: 0, open: new Set<number>() })

  /** 请求可能乱序返回，只认更晚发出的那一次。报进度的（`quiet`）先回来了，也要让着更早发出、还没回来的：不然刚选的答案会被顶掉。 */
  const run = useCallback(async (task: () => Promise<StateReply>, quiet = false): Promise<boolean> => {
    const { open } = tickets.current
    const ticket = (tickets.current.next += 1)
    open.add(ticket)
    const result = await task().finally(() => open.delete(ticket))
    if (ticket < tickets.current.applied || (quiet && [...open].some((other) => other < ticket))) return true
    tickets.current.applied = ticket
    setReply(result)
    setLoadFailed(false)
    return true
  }, [])
  const act = useCallback(async (task: () => Promise<StateReply>): Promise<boolean> => {
    setNotice(null)
    try { return await run(task) } catch { setNotice(copy.failed); return false }
  }, [copy.failed, run])

  const offline = still || sample !== undefined
  /** 按住快进时，平常是几倍速。 */
  const usual = useRef<number | null>(null)
  const player = useMemo(() => new LecturePlayer({
    offline,
    // 进度没报上去不影响听课，下一步会再报
    onCursor: (cursor, rate) => { run(() => api.cursor(cursor, usual.current ?? rate), true).catch(() => undefined) },
    onAnchor: (id, anchor) => { run(() => api.anchor(id, anchor)).catch(() => undefined) },
    // 没记上也不影响这一次，只是下回打开会再问
    onGuess: (id, target, guess) => { run(() => api.guess(id, target, guess)).catch(() => undefined) },
    verdict: (action, guess) => verdictText(action, guess, spoken.current),
    onVoiceFail: () => voiceFailed.current(),
  }), [api, run, offline])
  useEffect(() => {
    player.setInstant(matchMedia('(prefers-reduced-motion: reduce)').matches)
    return () => player.dispose()
  }, [player])
  // 遇到能先猜的图，停不停下来请他试，由他在设置里定。学法不拦：选了听老师讲，也照样请
  const offer = trying !== 'listen'
  useEffect(() => player.setOffer(offer), [player, offer])
  useEffect(() => player.setReading(reading), [player, reading])
  // 每节课都是新的播放器，照学习者上次选的来
  useEffect(() => player.setPace(pace), [player, pace])
  useEffect(() => player.setRate(speed), [player, speed])
  useEffect(() => {
    if (!sound) return undefined
    const wake = (): void => { void wakeVoice(spoken.current, choice) }
    wake()
    return warmVoices(wake)
  }, [sound])
  const view = useSyncExternalStore(player.subscribe, player.getView, player.getView)

  const refresh = useCallback(() => { run(() => api.state(player.getView().phase === 'empty')).catch(() => setLoadFailed(true)) }, [api, player, run])
  useEffect(refresh, [refresh, signal, starting])
  const running = reply?.tutorRunning === true
  // 推送是主要途径，轮询只兜底：导师在忙时 3 秒一次，平时 15 秒一次
  useEffect(() => {
    if (!reply?.view) return undefined
    const timer = setInterval(refresh, running ? 3000 : 15_000)
    return () => clearInterval(timer)
  }, [refresh, running, reply?.view === null])

  const lecture = reply?.view
  const waitingAnswer = useMemo(() => !offline && !!lecture && pending(lecture).ids.length > 0, [lecture, offline])
  spoken.current = lecture?.lecture.locale ?? locale
  const pauses = useMemo(() => (lecture && !shared ? pausesOf(lecture) : []), [lecture, shared])
  useEffect(() => { if (lecture) player.load(lecture.segments, lecture.lecture.cursor, lecture.lecture.raised) }, [player, lecture])
  useClock(player, view.phase === 'playing' || view.onward)

  /** 先记下「已经在问」，回答再快也认得出来。没发成就留在输入框，写好的话还在。 */
  const send = async (text: string, circled?: Circled, known?: boolean, point?: number, edit?: Revise): Promise<void> => {
    player.asked()
    const trial = !known ? visibleTrial(root.current, circled?.at) : undefined
    if (await act(() => edit ? api.question(text, circled, false, point, undefined, edit) : trial ? api.question(text, circled, known, point, trial) : api.question(text, circled, known, point))) { setQuestion('sent'); setPen(false) }
    else { player.asked(false); setQuestion('typing') }
  }
  /** 板上的按钮替学习者举手问一句，不用再打开输入框。问的都是记下来过的：猜偏的那张图、小测里答错的题。 */
  const askFor = (text: string, point?: number, edit?: Revise): void => { player.interrupt(); setPicked(null); setQuestion('sent'); void send(text, undefined, true, point, edit) }
  /** 拿起笔：讲课停下来等着，在板上圈哪就问哪。 */
  const takePen = (): void => { player.interrupt(); setWritten(null); setPicked(null); setQuoted(null); setMissed(false); setPen(true); root.current?.focus({ preventScroll: true }) }
  /** 选中了几个字点「问这段」：和圈好了一样，等着写问题。 */
  const takeQuote = ({ circled, words }: Quoted): void => { player.interrupt(); setWritten(null); setMissed(false); setPicked(circled ? { circled, raw: [], quoted: true } : null); setQuoted(circled ? null : words); setPen(true) }
  /** 写在板上的字拿去问：连同写在哪样板书旁边，放进提问的框里。 */
  const takeWritten = (): void => {
    const found = writtenOn(root.current?.querySelector('.dt2-wb-board') ?? null, copy.spots)
    if (!found) return
    player.interrupt()
    jots.close()
    setMissed(false); setPicked(null); setWritten(found.written); setQuoted(found.words ?? null); setPen(found.words !== undefined)
  }
  const efforts = useEfforts(api, view.active >= 0 && !still && !sample, (view.phase === 'interrupted' && question === 'typing') || (view.phase === 'part-end' && !still && !sample))
  const finished = view.phase === 'done'
  useEffect(() => { if (finished) onFinished?.() }, [finished])
  const canAsk = ask !== null && view.active >= 0
  useEffect(() => {
    if (!canAsk) return
    askFor(ask, askPoint ?? undefined)
    onAsked?.()
  }, [canAsk])

  // 提问发出去以后，导师停下来却没在白板上回答，就提示去看对话
  useEffect(() => { if (view.phase !== 'interrupted') { setQuestion('typing'); setPen(false); setPicked(null); setQuoted(null); setWritten(null) } }, [view.phase])
  useEffect(() => {
    if (question !== 'sent' || running) return undefined
    const timer = setTimeout(() => setQuestion('unanswered'), 2500)
    return () => clearTimeout(timer)
  }, [question, running])

  const { note: voiceNote, apply: applyVoice, renew, speak } = useStageVoice({ player, want: lecture?.lecture.locale, choice, sound, shared, early: !offline && lecture?.lecture.finishedAt === undefined, failed: voiceFailed })
  const retell = useRetell({ api, act, lecture, running, speak: (text, onEnd, ahead) => speak(text, view.rate, onEnd, ahead) })
  const talking = retell?.on === true && view.phase === 'done' ? retell : undefined
  // 圈东西问、换自己来讲的时候，写写画画先收起来
  useEffect(() => { if (pen || talking) jots.close() }, [pen, talking !== undefined])
  // 轮到学习者讲：板书收起来，面前只摆几张图和数据。上一遍没讲清的、已经指着讲过的，一定摆上
  const laying = talking?.stage === 'tell'
  const wanted = laying ? [...talking.gaps.map(({ shown }) => shown?.at), ...talking.lines.map(({ circled }) => circled?.at)].filter((at) => at !== undefined).join() : ''
  const desk = useMemo(() => (laying ? deskOf(foldBoard(view.beats, lecture?.segments), (at) => wanted.split(',').includes(at)) : null), [laying, view.beats, lecture?.segments, wanted])
  const play = (): void => { void applyVoice(sound).then(() => player.play()) }
  const replay = (): void => { void applyVoice(sound).then(() => player.restart()) }
  const followUp = still || sample !== undefined || !api.followup
    ? undefined
    : async (id: string, move: AskFollowMove): Promise<void> => {
        if (move.act === 'open') player.holdFollowup(id)
        const ok = await act(() => api.followup!(id, move))
        if (!ok && move.act === 'open') player.releaseFollowup(id)
      }
  // 试听课是点了「试听一下」进来的，不用再点一次播放
  const autoplay = sample !== undefined && view.phase === 'ready'
  useEffect(() => { if (autoplay) play() }, [autoplay])
  /** 两段中间手一动，就是还想看看，不往下讲了。 */
  const stay = (): void => { if (view.onward) player.pause() }
  const [calledAt, setCalledAt] = useState<number | null>(null)
  const onKeyDown = (event: KeyboardEvent): void => {
    if (talking) { if (event.key === 'Escape' && !event.nativeEvent.isComposing) { event.stopPropagation(); talking.close() } return }
    if (event.key === 'Escape' && pen) { event.stopPropagation(); player.resume() }
  }
  // 点了「圈一下」，那个按钮就没了，焦点落回页面，上面那个收不到
  useEffect(() => {
    if (!pen) return undefined
    const leave = (event: globalThis.KeyboardEvent): void => { if (event.key === 'Escape' && !event.defaultPrevented && event.target === document.body) player.resume() }
    document.addEventListener('keydown', leave)
    return () => document.removeEventListener('keydown', leave)
  }, [pen, player])
  const { fast, press } = useKeys({ root, player, blocked: pen || talking !== undefined || view.active < 0, play, usual })

  const opening = <div className="dt2-wb-stage"><Opening say={copy.opening} /></div>
  if (!reply) return loadFailed ? <Hero topic={prefill?.topic ?? ''} title={copy.loadFailed} say={copy.loadFailedHint}><button type="button" className="dt2-btn dt2-btn-accent" onClick={refresh}>{copy.retry}</button></Hero> : opening
  if (!lecture) {
    return (
      <div className="dt2-wb-stage">
        <StartForm prefill={prefill} starting={starting} onStart={async (topic, background) => { if (await act(() => api.start({ topic, locale, ...(background ? { background } : {}) }))) onStarted?.() }} />
        {(notice || startFailed) && <p className="dt2-wb-notice" role="alert">{notice ?? copy.failed}</p>}
      </div>
    )
  }
  if (view.phase === 'empty') {
    // 课读到了，只是还没装进播放器：这一眼不能说「导师停下了」
    if (lecture.segments.length > 0) return opening
    if (running) return <Preparing topic={lecture.lecture.topic} since={calledAt ?? Date.parse(lecture.lecture.requestedAt ?? lecture.lecture.createdAt)} brief={points && { ask: puzzle, points }} onSample={onSample} />
    return (
      <Hero topic={lecture.lecture.topic} say={reply.prompted === false ? copy.noAgent : copy.idle} data-dt2-wb-phase="empty">
        <div className="dt2-row">
          <button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" data-dt2-wb-act="call-again" onClick={() => { setCalledAt(Date.now()); void act(() => api.more()) }}>{copy.callAgain}</button>
          {onChat && <button type="button" className="dt2-btn dt2-btn-lg" data-dt2-wb-act="open-chat" onClick={onChat}>{copy.openChat}</button>}
        </div>
        {notice && <p className="dt2-error" role="alert">{notice}</p>}
      </Hero>
    )
  }
  /** 正讲的这一步没画出来，导师也还没补画过。补画的那份回答不记问的是什么，别的提问都记。 */
  const here = view.beats[view.active]
  const blank = !!here && needsRedraw(lecture.segments, here.segment, here.index)
  const listen = reading ? 'read' : sound ? 'sound' : 'mute'
  const listenBy = (way: Listening): void => {
    if (way === 'sound') renew()
    setBoardPrefs(way === 'read' ? { read: true } : { read: false, sound: way === 'sound' })
    setNotice(null)
    void applyVoice(way === 'sound')
  }
  const noticeNode = notice ?? voiceNote
  if (view.active < 0) {
    if (sample) return <div className="dt2-wb-stage" />
    return (
      <div className="dt2-wb-stage">
        <Hero topic={lecture.lecture.topic} say={shared ? copy.sharedReady : reading ? copy.readReady : copy.ready} data-dt2-wb-phase={view.phase}>
          <button type="button" className="dt2-btn dt2-btn-accent dt2-btn-lg" data-dt2-wb-act="play" onClick={play}><Icon name={reading ? 'book' : 'play'} />{reading ? copy.startRead : copy.play}</button>
          <div className="dt2-hero-sound"><ListenPick value={listen} onPick={listenBy} /><small>{copy.listenHints[listen]}</small></div>
          {sound && (picking ? <div className="dt2-hero-voice"><VoicePick locale={lecture.lecture.locale} ownOnly={shared} /></div> : <button type="button" className="dt2-btn-link" data-dt2-wb-act="change-voice" onClick={() => setPicking(true)}>{copy.changeVoice}</button>)}
        </Hero>
        {noticeNode && <p className="dt2-wb-notice" role="alert">{noticeNode}</p>}
        {!shared && <VoiceSettingsDialog />}
      </div>
    )
  }
  return (
    <SymbolTopic.Provider value={`${subject} ${lecture.lecture.topic}`}><div ref={root} className="dt2-wb-stage" tabIndex={-1} onKeyDown={onKeyDown} onClickCapture={event => { if (view.phase === 'playing' && event.target instanceof Element && event.target.closest('[data-dt2-ipa]')) player.pause() }} onPointerDownCapture={stay} onWheelCapture={stay} data-fast={fast ?? undefined} {...press}>
      {fast !== null && <p className="dt2-wb-fast" role="status">{copy.fast(fast)}</p>}
      <Board segments={lecture.segments} questionTopic={points||puzzle||lecture.lecture.background?undefined:lecture.lecture.topic} player={player} view={view} notice={noticeNode} onReview={onReview} onHome={onHome} onReplay={replay} look={look} onHear={reading ? undefined : (id) => { void applyVoice(sound).then(() => player.replayFrom(id)) }} end={end} sample={sample?.from} shared={shared} share={shareKey === undefined ? undefined : { lessonKey: shareKey, title: lecture.lecture.topic }} onReply={async (id, text) => { await act(() => api.reply(id, text)) }} onFollowUp={followUp} onAsk={still || sample ? undefined : (text) => askFor(text)}
        pauses={pauses} check={check} retell={retell} tell={learn === 'tell'} points={points} talk={talking && { covered: talking.covered, goto: talking.goto, desk: talking.covered ? desk : null, at: talking.draft.spot?.circled.at }}
        // 面前只摆图、关键的字挡着时，自己记的也先收起来，不然就是照着念
        jots={shared || talking?.covered ? undefined : still || sample ? jots : { ...jots, ask: takeWritten }}
        onCircle={talking ? (talking.stage === 'tell' ? talking.point : undefined) : pen && view.phase === 'interrupted' ? (next, words) => { setMissed(next === null && !words); if (next || words) { setPicked(next); setQuoted(words ?? null) } } : undefined} rings={talking ? talking.rings : ringsOf(lecture, view, picked, question === 'sent', running)} />
      {talking ? <RetellDock side={talking} desk={desk !== null} inCourse={end !== undefined} /> : <Controls
        player={player} view={view} tutorRunning={running} waitingAnswer={waitingAnswer} listen={listen} locale={lecture.lecture.locale} question={question} onPlay={play}
        onListen={listenBy}
        // 「讲深一点」是听懂了才问的，不算没懂的地方
        onAsk={(text) => send(pen && quoted !== null ? copy.quoteAsk(quoted, text) : text, pen ? picked?.circled : undefined, !pen && text === copy.ways.at(-1)![1])}
        efforts={efforts} lost={blank} onRedraw={still || sample ? undefined : () => askFor(copy.redrawAsk)}
        pen={still ? undefined : { on: pen, words: picked?.circled.words ?? quoted ?? undefined, quoted: picked ? picked.quoted === true : quoted !== null, missed, written: written ?? undefined, start: takePen, stop: () => { setPen(false); setPicked(null); setQuoted(null) } }}
        onMore={() => { void act(() => api.more()) }}
        onChat={onChat} hints={sample?.hints} shared={shared} still={still} tune={tune} jots={jots} quick={quick}
      />}
      {!still && !talking && !pen && !(jots.on && jots.tool !== 'hand') && (view.phase !== 'interrupted' || question === 'typing') && <QuoteButton root={root} onQuote={takeQuote} />}
      {!shared && <VoiceSettingsDialog />}
    </div></SymbolTopic.Provider>
  )
}
