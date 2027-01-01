import { describe, expect, it } from 'vitest'

import { foldBoard } from '../../src/client/lecture/fold.js'
import { LecturePlayer } from '../../src/client/lecture/player.js'
import { kindsIn, pile, splitting } from '../../src/client/lecture/views/piles.js'
import type { Segment, Step } from '../../src/model/lecture/types.js'

const write = (id: string): Step => ({ say: `讲 ${id}。`, do: { type: 'write', id, text: '板书' } })
const bars: Step = { say: '看这张图。', do: { type: 'bars', id: 'b', items: [{ label: '甲', value: 1 }, { label: '乙', value: 2 }] } }
const ask: Step = { say: '你来算。', do: { type: 'ask', question: '是几？', options: ['1', '2'], answer: '1' } }
const seg = (seq: number, steps: Step[], more: Partial<Segment> = {}): Segment => ({ v: 1, id: `s${seq}`, sessionId: 'x', seq, kind: 'lesson', title: `第${seq}段`, steps, createdAt: '', ...more })

function setup(segments: Segment[], cursor?: { segmentId: string; step: number }) {
  const cursors: string[] = []
  const player = new LecturePlayer({ onCursor: (c) => cursors.push(`${c.segmentId}:${c.step}`) })
  player.setReading(true)
  player.load(segments, cursor)
  return { player, cursors, look: () => { const { phase, beats, since, onward } = player.getView(); return [phase, beats.length, since, onward] } }
}

describe('自己读', () => {
  it('一段一次摆完，停在末尾等人点，不自己往下走；只报最后一步', () => {
    const { player, cursors, look } = setup([seg(1, [write('a'), write('b'), write('c')]), seg(2, [write('d')], { last: true })])
    player.play()
    expect(look()).toEqual(['part-end', 3, 's1:0', false])
    for (let t = 0; t < 10_000; t += 100) player.tick(100)
    expect(look()[1]).toBe(3)
    player.play()
    expect(look()).toEqual(['done', 4, 's2:0', false])
    expect(cursors).toEqual(['s1:2', 's2:0'])
  })
  it('有题就停在题上，答完才有下一段', () => {
    const first = seg(1, [write('a'), ask])
    const { player, look } = setup([first, seg(2, [write('b')])])
    player.play()
    expect(look()[0]).toBe('asking')
    player.load([{ ...first, reply: '1' }, seg(2, [write('b')])])
    expect(look().slice(0, 2)).toEqual(['part-end', 2])
  })
  it('布置了练习就停在那里，答案先不摆出来；重开、从听改成读都一样', () => {
    const steps: Step[] = [write('a'), { say: '轮到你算。' }, { say: '答案是 5。' }]
    const { player, look } = setup([seg(1, steps)])
    const stopped = (it: LecturePlayer) => { const { phase, beats, yours } = it.getView(); return [phase, beats.length, yours] }
    player.play()
    expect(stopped(player)).toEqual(['paused', 2, true])
    player.play()
    expect(look()).toEqual(['part-end', 3, 's1:2', false])
    const again = setup([seg(1, steps)], { segmentId: 's1', step: 1 }).player
    expect(stopped(again)).toEqual(['paused', 2, true])
    const heard = new LecturePlayer()
    heard.load([seg(1, steps)], { segmentId: 's1', step: 1 })
    heard.setReading(true)
    expect(stopped(heard)).toEqual(['paused', 2, true])
  })
  it('举手问完，回答一次摆出来；回去时还在原来那一段', () => {
    const lesson = [seg(1, [write('a'), write('b')]), seg(2, [write('c')])]
    const { player, look } = setup(lesson)
    player.play(); player.interrupt(); player.asked()
    player.load([...lesson, seg(3, [write('x'), write('y')], { kind: 'answer', anchor: 's1:1' })])
    expect(look()).toEqual(['answered', 4, 's3:0', false])
    player.resume()
    expect(look().slice(0, 3)).toEqual(['part-end', 4, 's1:0'])
  })
  it('听到一半改成自己读，这一段剩下的马上摆出来；上次停在半截的也一样', () => {
    const player = new LecturePlayer()
    player.load([seg(1, [write('a'), write('b'), write('c')])])
    player.play()
    expect(player.getView().beats).toHaveLength(1)
    player.setReading(true)
    expect([player.getView().phase, player.getView().beats.length]).toEqual(['part-end', 3])
    expect(setup([seg(1, [write('a'), write('b'), write('c')])], { segmentId: 's1', step: 0 }).look().slice(0, 2)).toEqual(['part-end', 3])
  })
  it('讲的话也在板上：写字的在板书上面，看图的在图下面，和图挨着', () => {
    const { player } = setup([seg(1, [write('a'), bars, { say: '再说一句。' }])])
    player.play()
    const { beats } = player.getView()
    const [group] = foldBoard(beats, undefined, true)
    expect(group!.items.map(({ kind }) => kind)).toEqual(['said', 'write', 'bars', 'said', 'said'])
    expect(foldBoard(beats)[0]!.items.map(({ kind }) => kind)).toEqual(['write', 'bars'])
    const only = setup([seg(1, [bars])])
    only.player.play()
    const alone = only.player.getView().beats
    expect(splitting(kindsIn(alone)).size).toBe(0)
    expect(splitting(kindsIn(alone, true)).size).toBe(1)
    expect(pile(foldBoard(alone, undefined, true)[0]!.items, true, false)[0]!.notes.map(({ kind }) => kind)).toEqual(['said'])
  })
})
