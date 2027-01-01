/** 要学生自己算的东西，讲到之前不能已经写在图上。这几条都是真上课时看到的。 */
import { describe, expect, it } from 'vitest'

import { unsolvedYet } from '../../src/client/lecture/chalk/withheld.js'
import { asked } from '../../src/client/lecture/physics/asked.js'
import type { Beat } from '../../src/model/lecture/order.js'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'
import type { Segment, Step } from '../../src/model/lecture/types.js'

const step = (say: string, action?: unknown): Step => ({ say, ...(action ? { do: action } : {}) }) as unknown as Step
const beatsOf = (id: string, steps: Step[], more = {}): Beat[] => {
  const segment = { id, seq: 1, kind: 'lesson', steps, ...more } as unknown as Segment
  return steps.map((one, index) => ({ key: `${id}:${index}`, segment, step: one, index, part: id }))
}

describe('现成的实验', () => {
  const lab = step('换一个电路。', { type: 'physics', id: 'walk', model: 'nodewalk', at: 'start' })
  const ask = (question: string, options?: string[]): Step => step(question, { type: 'ask', question, ...(options ? { options } : {}) })
  const work = beatsOf('s1', [lab, ask('用节点电压法求节点 X 的电压和三条支路的电流。')])
  it('后面要他自己算的，先只摆条件；答过了、往下讲了就画出来', () => {
    expect(asked(work, 0, 0, true)).toBe(true)
    expect(asked(work, 0, 1, true)).toBe(true)
    expect(asked(beatsOf('s1', work.map(({ step: one }) => one), { reply: '6 V' }), 0, 1, true)).toBe(false)
    expect(asked([...work, ...beatsOf('s2', [step('核对一下。')])], 0, 2, true)).toBe(false)
  })
  it('后面没有提问、要他照着图读、拿现在这组来比的，照旧画全', () => {
    expect(asked(beatsOf('s1', [lab, step('看电流。')]), 0, 0, true)).toBe(false)
    expect(asked(beatsOf('s1', [lab, ask('照着图读出节点 X 的电压。')]), 0, 0, true)).toBe(false)
    expect(asked(beatsOf('s1', [lab, ask('把右边电源换成 9 V，I₂ 会怎样？', ['变大', '变小'])]), 0, 0, true)).toBe(false)
  })
  it('整个过程已经放完再出的选择题，要对着结果想，不藏', () => {
    expect(asked(beatsOf('s1', [lab, ask('哪一节电池在充电？', ['10 V', '3 V'])]), 0, 0, false)).toBe(false)
    expect(asked(work, 0, 0, false)).toBe(true)
  })
})

describe('现搭的电路', () => {
  const chalk = (more = {}) => ({ type: 'chalk', id: 'c', domain: 'circuit', parts: [
    { id: 'V1', kind: 'source', a: 'B1', b: '0', value: 12 }, { id: 'R1', kind: 'resistor', a: 'B1', b: 'A', value: 1 },
    { id: 'V2', kind: 'source', a: 'B2', b: '0', value: 9 }, { id: 'R2', kind: 'resistor', a: 'B2', b: 'A', value: 0.5 },
    { id: 'RL', kind: 'resistor', a: 'A', b: '0', value: 6 }], ...more }) as unknown as Chalk
  const scene = chalk()
  const beats = beatsOf('s1', [step('这是你要算的电路：12 V、9 V 两节电池给 6 Ω 供电。', scene), step('先列节点方程。'),
    step('解出来。', { type: 'derive', id: 'd', lines: [{ tex: 'U=\\frac{180}{19}\\approx 9.47' }, { tex: 'I_1=2.53' }] })])
  it('一画出来只标已知数，算到那一步才写结果', () => {
    expect([0, 1, 2].map((active) => unsolvedYet(beats, 0, active, scene))).toEqual([true, true, false])
  })
  it('后面又拿出来看、往下讲了，就写全', () => {
    expect(unsolvedYet([...beats.slice(0, 2), ...beatsOf('s1', [step('再看这张图。', { type: 'show', target: 'c' })])], 0, 2, scene)).toBe(false)
    expect(unsolvedYet([...beats.slice(0, 2), ...beatsOf('s2', [step('下一段。')])], 0, 2, scene)).toBe(false)
  })
  it('导师点了要看哪一个、接了表的，照旧显示', () => {
    const focused = chalk({ focus: ['R1'] })
    expect(unsolvedYet(beatsOf('s1', [step('看 R1。', focused)]), 0, 0, focused)).toBe(false)
  })
})
