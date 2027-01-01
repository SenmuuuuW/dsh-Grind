import { handsOf, pendingParts } from './pending.js'
import type { LectureView, RaisedHand } from './types.js'

const sameStep = (a: RaisedHand, b: RaisedHand): boolean =>
  a.cursor?.segmentId === b.cursor?.segmentId && a.cursor?.step === b.cursor?.step

/** One answer can only inherit one drawing. A learner edit also belongs to one question. */
export function handFrameIssue(view: LectureView, replyTo?: readonly string[]): string | undefined {
  if (!replyTo || replyTo.length < 2) return
  const hands = handsOf(view.lecture).filter(h => replyTo.includes(h.id))
  const first = hands[0]
  if (first && hands.some(h => h.edit || !sameStep(h, first))) {
    return 'rejected: these questions refer to different board frames or edits. Answer them separately, one pending ID in replyTo at a time. Nothing was cleared.'
  }
}

/** Projection for the tutor only. Keep real playback and the pending queue untouched.
 * Without replyTo follow the same latest hand as the lecture's question/asked fields.
 * playedParts() uses this cursor to truncate the lesson and replay its answer anchors. */
export function handFrame(view: LectureView, replyTo?: readonly string[]): LectureView {
  const { lecture, segments } = view
  const all = handsOf(lecture)
  const selected = replyTo ? all.filter(h => replyTo.includes(h.id)) : all
  const hand = selected.at(-1)
  if (!hand) {
    const promised=pendingParts(segments).promises.filter(s=>!replyTo||replyTo.includes(s.id))
    const one=promised.length===1?promised[0]:undefined
    // A promised second half may arrive after the learner has gone back to
    // the lesson. Keep its frame. While still in the reply, use the reply itself.
    if(!one?.frame||lecture.cursor?.segmentId===one.id)return view
    return {...view,lecture:{...lecture,cursor:one.frame}}
  }
  const issue = handFrameIssue(view, replyTo)
  if (!hand.cursor && selected.length === all.length && !issue) return view
  const saved = hand.cursor ?? lecture.cursor
  const valid = saved && segments.some(s => !s.dropped && s.id === saved.segmentId && s.steps[saved.step])
  const cursor = valid && !issue ? saved : undefined
  // stateSummary lists all pending questions. Do not recompute a different
  // hand's edit against this frame, even if both drawings use the same ID.
  const hands = selected.map(h => h.edit && (!cursor || h !== hand) ? { ...h, edit: undefined } : h)
  return { segments, lecture: { ...lecture, cursor, hands, asked: hand.asked,
    question: hand.question, point: hand.point, mends: hand.mends } }
}
