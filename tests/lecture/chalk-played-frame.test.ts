import { expect, it } from 'vitest'
import { foldBoard, type Item } from '../../src/client/lecture/fold.js'
import { LecturePlayer } from '../../src/client/lecture/player.js'
import { revise } from '../../src/model/lecture/chalk/state.js'
import { elementsOf } from '../../src/model/lecture/elements.js'
import { playedParts, progressOf, stateSummary } from '../../src/model/lecture/guide.js'
import { orderBeats } from '../../src/model/lecture/order.js'
import { tuned } from '../../src/model/lecture/physics/registry.js'
import { SegmentSchema } from '../../src/model/lecture/schema.js'
import type { Action, Cursor, LectureView, Segment } from '../../src/model/lecture/types.js'

const cursor = (n: number, step: number): Cursor => ({ segmentId: 's' + n, step })
const part = (n: number, actions: Action[], anchor?: string, frame?: Cursor): Segment => ({
  v: 1, sessionId: 'lesson', id: 's' + n, seq: n, kind: anchor ? 'answer' : 'lesson', anchor, frame,
  title: '举手前后', createdAt: '', steps: actions.map(doIt => ({ say: '看当前条件。', do: doIt })),
})
const state = (segments: Segment[], at: Cursor): LectureView => ({
  segments, lecture: { v: 1, topic: '举手', locale: 'zh', createdAt: '', sessionId: 'lesson', cursor: at },
})
const board = (v: LectureView) => elementsOf(playedParts(v, progressOf(v).current), true)
const cells = (parts: Segment[]) => foldBoard(orderBeats(parts, new Map(), new Set()), parts)
const lens: Action = { type: 'physics', model: 'lens', id: 'glass', params: [{ key: 'distance', value: 2 }, { key: 'focal', value: 1 }] }
const show: Action = { type: 'show', target: 'glass' }
const set = (key: string, value: number): Action => ({ type: 'tune', target: 'glass', params: [{ key, value }] })
const distance = (value: number) => set('distance', value)
const focal = (value: number) => set('focal', value)
function final(item: Item | undefined) {
  if (item?.kind === 'physics') return item.moves.reduce((a, move) => tuned(a, move.action), item.action)
  if (item?.kind === 'chalk') return item.moves.reduce((a, move) => {
    const next = revise(a, move.action)
    if (!next.ok) throw Error('invalid drawing')
    return next.scene
  }, item.action)
}

it('借用举手时已调过的 3 cm 再调焦距，嵌套问答接原帧，回正文仍是 7 cm', () => {
  const lesson = part(1, [lens, distance(3), distance(7), show, distance(12)])
  const answer = part(2, [focal(2), show], 's1:2', cursor(1, 1))
  const follow = part(3, [focal(5)], 's2:0', cursor(2, 0))
  const parts = [lesson, answer, follow]
  const original = structuredClone(parts)
  const groups = cells(parts)
  expect(groups.map(g => g.key)).toEqual(['s1:0', 's2:0', 's3:0', 's2:1', 's1:3'])
  const frames = [cursor(1, 2), cursor(2, 0), cursor(3, 0), cursor(2, 1), cursor(1, 4)]
  for (const [i, at] of frames.entries()) expect(final(groups[i]!.items[0])).toEqual(board(state(parts, at)).get('glass'))
  expect(groups.map(g => {
    const a = final(g.items[0])
    return a?.type === 'physics' && a.params?.map(p => p.value)
  })).toEqual([[7, 1], [3, 2], [3, 5], [3, 2], [12, 1]])
  const resumed = board(state(parts, cursor(1, 3))).get('glass')
  expect(resumed).toMatchObject({ params: [{ value: 7 }, { value: 1 }] })
  expect(final(foldBoard(orderBeats(parts, new Map(), new Set()).slice(0, -1), parts).at(-1)?.items[0])).toEqual(resumed)
  expect(stateSummary(state(parts, cursor(3, 0)), 'continue', false)).toContain('distance=3')
  expect(parts).toEqual(original)
})

it('同位置两个问题各用原图，第三个问题沿第一份答复的特定一步继续，插入顺序不变', () => {
  const wire: Action = { type: 'chalk', id: 'wire', domain: 'circuit', parts: [
    { kind: 'source', id: 'E', a: 'a', b: '0', value: 3 }, { kind: 'resistor', id: 'R', a: 'a', b: '0', value: 8 },
  ] }
  const change = (id: string, value: number): Action => ({ type: 'revise', target: 'wire', set: [{ id, value }] })
  const lesson = part(1, [wire, change('E', 7), { type: 'show', target: 'wire' }])
  const first = part(2, [change('R', 12), change('R', 15)], 's1:1', cursor(1, 0))
  const second = part(3, [change('E', 9)], 's1:1', cursor(1, 0))
  const follow = part(4, [change('E', 5)], 's1:1', cursor(2, 0))
  const parts = [lesson, first, second, follow]
  const groups = cells(parts)
  expect(groups.map(g => g.segmentId)).toEqual(['s1', 's2', 's3', 's4', 's1'])
  expect(groups.map(g => {
    const a = final(g.items[0])
    return a?.type === 'chalk' && a.parts.map(p => p.value)
  })).toEqual([[7, 8], [3, 15], [9, 8], [5, 12], [7, 8]])
  expect(board(state(parts, cursor(4, 0))).get('wire')).toEqual(final(groups[3]!.items[0]))
})

it('举手后退回上一段，保存再打开仍只借用当时那一步，不露出后面的条件', () => {
  const parts = [
    part(1, [{ type: 'write', id: 'note', text: '准备' }]),
    part(2, [lens, distance(3), distance(7)]),
    part(3, [show], 's1:0', cursor(2, 1)),
  ].map(p => SegmentSchema.parse(JSON.parse(JSON.stringify(p))))
  const player = new LecturePlayer()
  player.load(parts, cursor(3, 0))
  const seen = () => foldBoard(player.getView().beats, parts)
  expect(player.getView().beats.map(b => b.key)).toEqual(['s1:0', 's3:0'])
  const item = seen()[1]!.items[0]
  expect(final(item)).toMatchObject({ params: [{ value: 3 }, { value: 1 }] })
  expect(item?.kind === 'physics' && item.moves.map(m => m.beat)).toEqual([-1])
  player.back()
  expect(seen().map(g => g.key)).toEqual(['s1:0'])
  expect(seen()[0]!.items.map(i => i.kind)).toEqual(['write'])
})

it('已跨节时不借后来才画的图，原帧丢失、越界、指向自身或较新段时也不退到当前图', () => {
  const early = part(1, [lens])
  const later = part(2, [distance(7), { type: 'write', id: 'new', text: '新条件' }])
  const q = part(3, [show, { type: 'show', target: 'new' }], 's2:1', cursor(1, 0))
  const valid = [early, later, q]
  expect([...board(state(valid, cursor(3, 1))).keys()]).toEqual(['glass'])
  expect(cells(valid).at(-1)?.items.map(i => i.kind)).toEqual(['physics'])
  for (const frame of [cursor(9, 0), cursor(1, 6), cursor(3, 0), cursor(4, 0)]) {
    const invalid = [early, later, { ...q, frame }, part(4, [distance(20)])]
    expect(cells(invalid).find(g => g.segmentId === 's3')?.items).toEqual([])
    expect(board(state(invalid, cursor(3, 1))).size).toBe(0)
  }
  expect(final(cells([early, later, { ...q, frame: undefined }]).at(-1)?.items[0])).toMatchObject({ params: [{ value: 7 }, { value: 1 }] })
})

it('勘误里临时改的量不进正文，勘误新画的图能继续用，尚未猜的图不拿来揭晓', () => {
  const original = part(1, [lens, distance(7), show, { type: 'show', target: 'newLens' }])
  const fix = { ...part(2, [distance(4), { ...lens, id: 'newLens' }], 's1:1', cursor(1, 0)), correction: true }
  const last = cells([original, fix]).at(-1)!
  expect(last.items.map(item => final(item))).toMatchObject([
    { id: 'glass', params: [{ value: 7 }, { value: 1 }] },
    { id: 'newLens', params: [{ value: 2 }, { value: 1 }] },
  ])
  const waiting = part(1, [{ type: 'physics', model: 'spring', id: 'block', guess: '哪儿最快？' }])
  const answer = part(2, [{ type: 'show', target: 'block' }], 's1:0', cursor(1, 0))
  expect(cells([waiting, answer]).at(-1)?.items).toEqual([])
  expect(cells([{ ...waiting, guesses: { block: null } }, answer]).at(-1)?.items).toHaveLength(1)
})
