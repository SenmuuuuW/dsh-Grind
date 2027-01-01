import { expect, it } from 'vitest'
import { elementsOf } from '../../src/model/lecture/elements.js'
import { playedParts, progressOf, stateSummary, stepAt } from '../../src/model/lecture/guide.js'
import { stepActions, type LectureView, type Segment, type Step } from '../../src/model/lecture/types.js'

const part = (seq: number, steps: Step[], anchor?: string): Segment => ({
  id: 's' + seq, sessionId: 'a', v: 1, kind: anchor ? 'answer' : 'lesson', createdAt: '', seq, title: '一条路', steps,
  ...(anchor ? { anchor, correction: seq === 2 } : {}),
})
const at = (segments: Segment[], segmentId: string, step: number): LectureView => ({
  segments, lecture: { v: 1, locale: 'zh', topic: '纠正', sessionId: 'a', createdAt: '', cursor: { segmentId, step } },
})
const played = (view: LectureView) => playedParts(view, progressOf(view).current)
const board = (view: LectureView) => elementsOf(played(view), true)

it('勘误临时在正文图上连一条路，插话里还能接着问，回到正文只留下划错和新写的结论', () => {
  const lesson = part(1, [
    { say: '两条小路相接。', do: { type: 'chalk', id: 'roads', domain: 'graph', parts: [
      ...['X', 'Y', 'Z'].map(id => ({ id, kind: 'vertex' })),
      { id: 'xy', kind: 'edge', from: 'X', to: 'Y' }, { id: 'yz', kind: 'edge', from: 'Y', to: 'Z' },
    ] } },
    { say: 'X 可以直达 Z。', do: { type: 'write', id: 'old', text: 'X 直达 Z' } },
    { say: '回到原图。' }, { say: '下一步。', do: { type: 'write', id: 'future', text: '终点' } },
  ])
  const fix = part(2, [
    { say: '原结论有错。', do: { type: 'cross', target: 'old' } },
    { say: '要直达，得额外加这条路。', do: { type: 'write', id: 'fixed', text: '原图必须经过 Y' },
      beside: { type: 'revise', target: 'roads', add: [{ id: 'xz', kind: 'edge', from: 'X', to: 'Z' }] } },
  ], 's1:1')
  const query = part(3, [{ say: '你问的是这条新增的路。' }], 's2:1')
  const parts = [lesson, fix, query]
  const edge = (v: LectureView) => {
    const g = board(v).get('roads')
    return g?.type === 'chalk' && g.parts.some(p => p.id === 'xz')
  }
  expect(board(at(parts, 's1', 1)).has('fixed')).toBe(false)
  expect(edge(at(parts, 's2', 1))).toBe(true)
  expect(edge(at(parts, 's3', 0))).toBe(true)
  const back = at(parts, 's1', 2)
  expect(edge(back)).toBe(false)
  expect(board(back).get('fixed')).toEqual(fix.steps[1]!.do)
  const summary = stateSummary(back, 'continue', false)
  expect(summary).toContain('old (write, crossed out as wrong)')
  expect(summary).toContain('hearing: "回到原图。"')
  expect(summary).toContain('Reserved IDs outside the current playback (do not reuse): future')
  expect(edge(at(parts, 's2', 1))).toBe(true)
})

it('同一步的新配图独立保留，去掉临时动作后仍能按原步号圈到它，后续向量留在正确的平面上', () => {
  const lesson = part(1, [
    { say: '起点在原点。', do: { type: 'plane', id: 'base', vectors: [{ name: 'u', x: 2, y: 1 }] } },
    { say: '现在继续。' },
  ])
  const fix = part(2, [
    { say: '先试着往上移。', do: { type: 'vector', target: 'base', name: 'tmp', x: 0, y: 3 } },
    { say: '看两张图的方向。', do: { type: 'show', target: 'base' }, beside: { type: 'plane', id: 'axes', vectors: [{ name: 'v', x: -2, y: -1 }] } },
    { say: '把这支箭头翻倍。', do: { type: 'vector', target: 'axes', name: 'w', combo: [{ of: 'v', by: 2 }] } },
  ], 's1:0')
  const back = at([lesson, fix], 's1', 1)
  const reached = played(back)
  expect(reached[1]!.steps.map(stepActions)).toEqual([[], [fix.steps[1]!.beside], [fix.steps[2]!.do]])
  expect(stepAt({ ...back, segments: reached }, 's2:1:v')).toEqual(stepAt(back, 's2:1:v'))
  expect(stateSummary(back, 'continue', false)).toContain('base (plane: u (2, 1)), axes (plane: v (-2, -1), w (-4, -2))')
})

it('探针不能从勘误里的同拍配图串回正文电路，自己的电路仍能标出探针', () => {
  const diagram = (id: string): Step['do'] => ({ type: 'schematic', id, circuit: { parts: [
    { kind: 'source', id: 'E', a: 'A1', b: 'A3', value: 6 },
    { kind: 'resistor', id: 'R', a: 'C1', b: 'C3', value: 3 },
  ], wires: ['A1-C1', 'A3-C3'] } })
  const lesson = part(1, [{ say: '电源是 6 V。', do: diagram('main') }, { say: '继续。' }])
  const fix = part(2, [
    { say: '电阻是 3 Ω。', do: { type: 'write', id: 'value', text: '3 Ω' },
      beside: { type: 'show', target: 'main' }, accent: { type: 'rewire', target: 'main', trace: 'R' } },
    { say: '再看一份。', beside: diagram('copy'), accent: { type: 'rewire', target: 'copy', trace: 'R' } },
  ], 's1:0')
  const parts = [lesson, fix]
  expect(board(at(parts, 's2', 1)).get('main')).toMatchObject({ trace: 'R' })
  const resumed = board(at(parts, 's1', 1))
  expect(resumed.get('main')).toEqual(lesson.steps[0]!.do)
  expect(resumed.get('copy')).toMatchObject({ trace: 'R' })
})
