import { describe, expect, it } from 'vitest'

import { liveFacts } from '../../src/host/lecture/live-board.js'
import { Kit } from '../../src/model/lecture/chalk/kit-build.js'
import { coveredReads, numbersSaid, unsaidReads } from '../../src/model/lecture/chalk/kit-said.js'
import { materialLine, materialOf } from '../../src/model/lecture/chalk/kit-shelf.js'
import type { Beat } from '../../src/model/lecture/order.js'
import type { Chalk, Segment, Step } from '../../src/model/lecture/types.js'

const use = (of: string, fields: Record<string, unknown>, more: Partial<Chalk> = {}): Chalk => ({ type: 'chalk', id: 'k', domain: 'kit', parts: [{ id: 'm', kind: 'use', of, ...fields }], ...more }) as Chalk
const area = use('area-between', { f: 'x*exp(-x)', g: '0', from: 0, to: 3 })
const beatsOf = (id: string, steps: readonly Step[], more: Partial<Segment> = {}): Beat[] => {
  const segment = { v: 1, id, sessionId: 's', seq: 1, kind: 'lesson', title: '', steps: [...steps], createdAt: '', ...more } as Segment
  return steps.map((step, index) => ({ key: `${id}:${index}`, segment, step, index, part: id }))
}
const words = (scene: Chalk, cover: readonly string[]): string => new Kit(scene, true, false, cover).board().marks.flatMap((mark) => ('text' in mark ? [mark.text] : [])).join(' ')

describe('图上算出来的数，讲到了才露', () => {
  it('一段话里的数：小数、分数、根号、百分数、科学记数法', () => {
    expect(numbersSaid('约 0.8009')).toContain(0.8009)
    expect(numbersSaid('x=\\dfrac{3}{4}')).toContain(0.75)
    expect(numbersSaid('2\\sqrt{3}').some((n) => Math.abs(n - 3.4641) < 1e-3)).toBe(true)
    expect(numbersSaid('大约 16\\%')).toContain(0.16)
    expect(numbersSaid('1,000 人')).toContain(1000)
    expect(numbersSaid('3.2\\times10^{-3}').some((n) => Math.abs(n - 0.0032) < 1e-9)).toBe(true)
  })

  it('一上来摆图不露面积，算到那一步才露，后面一直露着', () => {
    const beats = [...beatsOf('s1', [{ say: '先看这块区域。', do: area }, { say: '竖着切成许多细条。' }]),
      ...beatsOf('s2', [{ say: '代入上下限。', do: { type: 'derive', id: 'd', lines: [{ tex: '1-4e^{-3}\\approx 0.8009' }] } }, { say: '这就是整块面积。' }])]
    expect([0, 1].map((at) => coveredReads(beats, 0, at, area, true).length > 0)).toEqual([true, true])
    expect([2, 3].map((at) => coveredReads(beats, 0, at, area, true))).toEqual([[], []])
  })

  it('选项里混着的答案不算说过，答了才算', () => {
    const ask: Step = { say: '你算算看。', do: { type: 'ask', question: '这块面积大约是多少？', options: ['0.8009', '0.5'], answer: '0.8009' } }
    expect(coveredReads(beatsOf('s1', [{ say: '看图。', do: area }, ask]), 0, 1, area, true).length).toBeGreaterThan(0)
    expect(coveredReads(beatsOf('s1', [{ say: '看图。', do: area }, ask], { reply: '0.8009' }), 0, 1, area, true)).toEqual([])
  })

  it('点名看那个数，或者整节讲完了，就不盖', () => {
    const [read] = new Kit(area, true, false).board().reads
    const pointed = { ...area, focus: [read!.id.replace('/', '.')] }
    expect(coveredReads(beatsOf('s1', [{ say: '看这里。', do: pointed }, { say: '接着。' }]), 0, 0, pointed, true)).not.toContain(read!.id)
    expect(coveredReads(beatsOf('s1', [{ say: '看图。', do: area }], { last: true }), 0, 0, area, true)).toEqual([])
  })

  it('题目给的数不盖；20 以内的整数只认图摆上以后说的', () => {
    const square = use('complete-square', { b: 2, c: 24 }), reads = new Kit(square, true, false).board().reads
    expect(unsaidReads(reads, square, '', '')).toEqual(['m/full', 'm/root'])
    expect(unsaidReads(reads, square, '分成 4 块', '补上一角是 25')).toEqual(['m/root'])
    expect(unsaidReads(reads, square, '', '补上一角是 25，x = 4')).toEqual([])
  })

  it('盖住的时候，图上用到它的字也写成问号，图下那句结果也先不说', () => {
    const square = use('complete-square', { b: 2, c: 24 })
    expect(words(square, [])).toContain('x + 1 = 5')
    expect(words(square, ['m/root'])).toContain('x + 1 = ?')
    expect(new Kit(square, true, false, ['m/root']).board().notes).toEqual([])
    expect(new Kit({ ...square, at: 1 }, true, false).board().notes).toEqual([])
    expect(new Kit(square, true, false).board().notes.join()).toContain('-6')
  })

  it('图下还没列出来的数，图上的字要是用到了，也先写成问号', () => {
    const slope = use('on-slope', { m: 5, angle: 30, mu: 0.2, motion: 'steady-up', g: 10 }, { at: 0 })
    const cover = coveredReads(beatsOf('s1', [{ say: '绳子沿坡往上拉，要用多大的力？', do: slope }, { say: '接着看。' }]), 0, 0, slope, true)
    expect(cover).toContain('m/T')
    expect(words(slope, cover)).toMatch(/T = \? N/)
    expect(words(slope, [])).toContain('T = 33.66 N')
    expect(liveFacts([{ say: '先看绳子。', do: slope }], new Map())[0]).toMatch(/stand as "\?".*pull T/)
  })

  it('告诉导师哪几个数还盖着；素材写清每一步多出什么', () => {
    const quiet = liveFacts([{ say: '先看这块区域。', do: area }], new Map())[0]!
    expect(quiet).toContain('stand as "?"')
    expect(liveFacts([{ say: '面积是 0.8009。', do: area }], new Map())[0]).not.toContain('stand as "?"')
    expect(materialLine(materialOf('complete-square')!)).toMatch(/Steps 0 to 3 \(1 adds .*3 adds .*the value of x\)/)
  })
})
