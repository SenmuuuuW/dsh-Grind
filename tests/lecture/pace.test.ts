/** 按还能听多久来备课，不按段数。 */
import { describe, expect, it } from 'vitest'

import { AHEAD_MS, listeningMs, MOST_AHEAD, nextHint, prepAfter, stateSummary } from '../../src/model/lecture/guide.js'
import type { Cursor, Lecture, LectureView, Segment } from '../../src/model/lecture/types.js'

/** 每步念 10 秒：一秒 4.8 个字。 */
const part = (seq: number, seconds: number, extra: Partial<Segment> = {}): Segment => ({
  v: 1, id: `p${seq}`, sessionId: 's', seq, kind: 'lesson', title: `第 ${seq} 段`, createdAt: '2026-12-26T00:00:00.000Z',
  steps: Array.from({ length: seconds / 10 }, () => ({ say: '讲'.repeat(48) })), ...extra,
})
const view = (segments: Segment[], cursor?: Cursor, extra: Partial<Lecture> = {}): LectureView => ({ lecture: { v: 1, sessionId: 's', topic: '总线', locale: 'zh', createdAt: '2026-12-26T00:00:00.000Z', cursor, ...extra }, segments })
const goOn = /^Call whiteboard_teach again now/
const stop = /^Stop now\. You will be asked/

describe('手里的课够听多久', () => {
  it('两段各 10 秒接着备，两段各 2 分钟就停', () => {
    expect(nextHint(view([part(1, 10), part(2, 10)]))).toMatch(goOn)
    expect(nextHint(view([part(1, 120), part(2, 120)]))).toMatch(stop)
    expect(nextHint(view([part(1, 120)]))).toMatch(goOn)
    expect(nextHint(view([]))).toMatch(/first lesson part/)
    const cold=stateSummary(view([],undefined,{topic:'为什么雨后常有彩虹？'}))
    expect(cold).toContain('Set kind to "lesson"')
    expect(cold).not.toContain('answer it now with kind "answer"')
    expect(stateSummary(view([part(1,30)],undefined,{raised:true,question:'为什么是两层？'}))).toContain('kind "answer"')
  })
  it('段子都很短，也不会一口气备太多', () => {
    const short = Array.from({ length: MOST_AHEAD }, (_, i) => part(i + 1, 10))
    expect(nextHint(view(short.slice(1)))).toMatch(goOn)
    expect(nextHint(view(short))).toMatch(stop)
  })
  it('只算还没听的；听得快，剩下的工夫就短', () => {
    const both = [part(1, 100), part(2, 100)]
    expect(listeningMs(view(both, { segmentId: 'p1', step: 0 }))).toBeCloseTo(200_000)
    expect(listeningMs(view(both, { segmentId: 'p1', step: 6 }))).toBeCloseTo(140_000)
    expect(listeningMs(view(both, { segmentId: 'p1', step: 0 }, { rate: 2 }))).toBeCloseTo(100_000)
    expect(AHEAD_MS).toBeGreaterThan(140_000)
  })
  it('正在听插话的回答：连后面没听完的那段课一起算', () => {
    const answer = part(3, 20, { kind: 'answer', anchor: 'p1:6' })
    expect(listeningMs(view([part(1, 100), part(2, 50), answer], { segmentId: 'p3', step: 1 }))).toBeCloseTo(10_000 + 30_000 + 50_000)
  })
})

describe('什么时候叫导师接着备', () => {
  it('还够听就不叫；快听完了才叫，同一段后面只叫一次，新的备好了又能再叫', () => {
    const both = [part(1, 100), part(2, 100)]
    const at = (step: number, extra?: Partial<Lecture>, list = both) => prepAfter(view(list, { segmentId: 'p1', step }, extra))
    expect(at(0)).toBeUndefined()
    expect(at(6)).toBe(2)
    expect(at(6, { wokenAfter: 2 })).toBeUndefined()
    expect(at(9, { wokenAfter: 2 }, [...both, part(3, 10)])).toBe(3)
    // 放快了，早点叫
    expect(at(0, { rate: 2 })).toBe(2)
  })
  it('这一段很长，后面还没备，也等到该叫的时候再叫', () => {
    const long = [part(1, 300)]
    expect(prepAfter(view(long, { segmentId: 'p1', step: 0 }))).toBeUndefined()
    expect(prepAfter(view(long, { segmentId: 'p1', step: 16 }))).toBe(1)
  })
  it('还没开讲、整堂课都备完了，不叫', () => {
    expect(prepAfter(view([part(1, 10)]))).toBeUndefined()
    expect(prepAfter(view([part(1, 10, { last: true })], { segmentId: 'p1', step: 0 }))).toBeUndefined()
  })
})
