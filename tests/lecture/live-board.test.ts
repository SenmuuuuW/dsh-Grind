/** 现场造图的说明常驻在讲课规则里。随进度只报：眼前是哪块板、怎么接着改。 */
import { describe, expect, it } from 'vitest'

import { boardHint, LIVE_BOARD, liveFacts } from '../../src/host/lecture/live-board.js'
import { engines } from '../../src/model/lecture/chalk/registry.js'
import { inspect } from '../../src/model/lecture/chalk/state.js'
import { wrongIn } from '../../src/model/sums/check.js'
import { bindCue, takeCues, type Cues } from '../../src/host/lecture/semantic-position.js'
import { readable, symbol } from '../../src/model/lecture/chalk/readable.js'
import { clockText } from '../../src/model/lecture/chalk/moment.js'
import type { LectureView, Segment, Step } from '../../src/model/lecture/types.js'

const graph: Step = { say: '举个例子，四个站。', do: { type: 'chalk', id: 'g', domain: 'graph', example: true, at: 0, parts: [
  { id: 'A', kind: 'vertex' }, { id: 'B', kind: 'vertex' }, { id: 'C', kind: 'vertex' },
  { id: 'ab', kind: 'edge', from: 'A', to: 'B' }, { id: 'bc', kind: 'edge', from: 'B', to: 'C' },
  { id: 'w', kind: 'walk', algorithm: 'bfs', start: 'A' },
] } }
const part = (steps: Step[]): Segment => ({ id: 's1', seq: 1, kind: 'lesson', title: '图', steps, createdAt: '' }) as unknown as Segment
const view = (steps: Step[], more: object = {}): LectureView => ({
  lecture: { v: 1, sessionId: 's', topic: '图的遍历', locale: 'zh', createdAt: '', cursor: { segmentId: 's1', step: steps.length - 1 }, ...more }, segments: [part(steps)],
}) as unknown as LectureView

describe('现场造图的说明', () => {
  it('每一种图的写法都在，每节课都一样，不看课名', () => {
    for (const { domain, guide } of engines) expect(LIVE_BOARD).toContain(`### ${domain}\n${guide}`)
  })
  it('报出眼前那块板的名字和改它的动作，讲课内容多了也找得到', () => {
    const scope = { title: '图的遍历' }
    expect(boardHint(view([graph, { say: '先记一句。', do: { type: 'write', id: 'n', text: '先进先出' } }]), scope)).toMatch(/"g".*revise/)
    expect(boardHint(view([graph, { say: '这张画错了。', do: { type: 'cross', target: 'g' } }]), scope)).not.toContain('"g"')
  })
  it('没有图的时候只提一下可能用得上的，不替导师决定', () => {
    expect(boardHint(undefined, { title: '图的广度优先遍历' })).toMatch(/graph/)
    expect(boardHint(undefined, { title: '写作里的比喻' })).toBe('')
  })
  it('每改一步，图上算出来的数都回给导师', () => {
    const steps: Step[] = [graph, { say: '走到第三个站。', do: { type: 'revise', target: 'g', at: 4 } }]
    const facts = liveFacts(steps, new Map())
    expect(facts).toHaveLength(2)
    expect(facts[1]).toMatch(/^step 2: .*A/)
  })
})

describe('谁看了都会这么补的，不退回', () => {
  it('在面上滑、没提坡度，就当平地', () => {
    const box = { type: 'chalk' as const, id: 'b', domain: 'motion' as const, at: 0, parts: [
      { id: 'box', kind: 'body', shape: 'block', m: 4, g: 10, mu: 0.2, speed: 3 },
      { id: 'push', kind: 'force', on: 'box', fx: 6, fy: 0 }, { id: 'clk', kind: 'clock', duration: 4 }] }
    const drawn = inspect(box)
    expect(drawn.ok && drawn.resolved.parts[0]).toMatchObject({ slope: 0 })
    expect(box.parts[0]).not.toHaveProperty('slope')
  })
  it('1 ÷ 2000 = 0.5 毫安差的一千倍是单位，不算错；数真错了照样报', () => {
    expect(wrongIn('电流是 $1 \\div 2000 = 0.5$ 毫安。')).toEqual([])
    expect(wrongIn('电流是 $1 \\div 2000 = 0.6$ 毫安。')).toHaveLength(1)
    expect(wrongIn('电流是 $1 \\div 2000 = 0.5$ 安。')).toHaveLength(1)
  })
})

describe('说到第几秒，图就停在第几秒', () => {
  const cart = { type: 'chalk' as const, id: 'c', domain: 'motion' as const, track: true, at: 0, parts: [
    { id: 'cart', kind: 'body', shape: 'block', m: 2.4, speed: 0 }, { id: 'pull', kind: 'force', on: 'cart', fx: 6, fy: 0, start: 0, end: 4 },
    { id: 'clk', kind: 'clock', duration: 7, read: 'vx' }] }
  const bind = (at: number | string) => {
    const cues: Cues = new Map(), action = { type: 'revise' as const, target: 'c', at }
    takeCues({ steps: [{ say: '', do: action }] }, cues)
    return bindCue({ ...action, at: 0 }, new Map([['c', cart]]), cues.get(0)!, '')
  }
  it.each([[4, 4 / 7 * 120], ['4 s', 4 / 7 * 120], [7, 120], [60, 120], [0, 0]])('at: %s', (at, frame) => {
    expect(bind(at)).toBeCloseTo(frame as number)
  })
  it('停在两帧中间也算得出来，进度条写秒', () => {
    const now = inspect({ ...cart, at: 4 / 7 * 120 })
    expect(now.ok && now.study.prediction?.value).toBeCloseTo(10)
    expect(clockText(inspectScene(cart), 4 / 7 * 120, 120)).toBe('4 / 7 s')
  })
  const inspectScene = (scene: typeof cart) => { const r = inspect(scene); if (!r.ok) throw new Error(r.issues.join()); return r.resolved }
})

describe('图上写给人看的字', () => {
  it.each([[0.5833333, 0.583], [16.421052, 16.4], [2.2360679, 2.24], [8.9996, 8.9996], [12.25, 12.25], [1234.5678, 1234.6], [4, 4], [-1 / 12, -0.0833]])('%s 写成 %s', (from, to) => {
    expect(readable(from)).toBe(to)
  })
  it.each([['R1', 'R', '1'], ['r1', 'R', '1'], ['Vm', 'V', 'm'], ['VCC', 'V', 'CC'], ['OUT', 'OUT', ''], ['IN', 'IN', '']])('%s', (id, head, sub) => {
    expect(symbol(id)).toEqual([head, sub])
  })
})
