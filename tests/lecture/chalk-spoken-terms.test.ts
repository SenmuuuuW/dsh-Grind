import { describe, expect, it } from 'vitest'
import { assertObjectJsonSchema, projectToolSchema } from '@deepseek-ai/dsh-tools'
import { teachParameters } from '../../src/host/lecture/teach-form.js'
import { TeachArgsSchema } from '../../src/model/lecture/schema.js'
import { checkTalk, unsaid } from '../../src/model/lecture/talk.js'
import type { LessonCard, Segment, Step } from '../../src/model/lecture/types.js'

const card = (...names: string[]): LessonCard => ({
  want: 'Find a route', stuck: 'Stops alone', because: 'Roads', try: 'Another route',
  words: names.map(word => ({ word, plain: 'A new word' })),
})
const part = (steps: Step[]): Segment => ({
  v: 1, sessionId: 'a', id: 's1', kind: 'lesson', seq: 1, createdAt: '', title: 'A trip by bus', steps,
})
const check = (steps: Step[], lesson: LessonCard) => checkTalk({
  kind: 'lesson', title: 'A trip by bus', topic: 'How do I represent routes?', steps,
  card: lesson, wonder: ['Why keep roads?', 'What can I do with this?'], before: [],
})

describe('Only count the words students see or hear on a chalk board', () => {
  it('allows the actual tool example before the teacher names its objects', () => {
    const { parameters } = projectToolSchema({
      name: 'whiteboard_teach', description: '', parameters: teachParameters(),
      output: { schema: {}, render: () => [] }, execute: async () => null,
    }, true)
    assertObjectJsonSchema(parameters)
    const examples = parameters.properties!.steps!.examples
    if (!Array.isArray(examples)) throw Error('Missing steps example')
    const { steps } = TeachArgsSchema.parse({ kind: 'lesson', title: 'A trip by bus', steps: examples[0] })
    const lesson = card('graph', 'vertex', 'edge')
    expect(check(steps, lesson)).toEqual([])
    expect(unsaid(lesson, [part(steps)])).toEqual(['graph', 'vertex', 'edge'])
  })

  it('ignores object references, bindings, deleted IDs and internal choices even after edits', () => {
    const steps: Step[] = [
      { say: '先看两站。', do: { type: 'chalk', id: 'network', domain: 'graph', parts: [
        { kind: 'vertex', id: 'port', label: '南门' }, { kind: 'vertex', id: 'bay', label: '北门' },
        { kind: 'edge', id: 'road', from: 'port', to: 'bay', weight: '$length' },
        { kind: 'walk', id: 'mode', start: 'port', view: 'matrix', algorithm: 'bfs' },
      ], vars: [{ name: 'length', min: 1, max: 8, step: 1, value: 2, label: '路程' }] } },
      { say: '换一种看法。', do: { type: 'revise', target: 'network', focus: ['bay'],
        set: [{ id: 'mode', start: 'bay', algorithm: 'dfs', view: 'list' }], drop: ['road'] } },
    ]
    const keys = ['network', 'port', 'bay', 'road', 'length', 'walk', 'matrix', 'bfs', 'dfs', 'list']
    expect(unsaid(card(...keys, '南门', '北门', '路程'), [part(steps)])).toEqual(keys)
  })

  it('keeps pane titles and display names without counting links or parameter names', () => {
    const scene: Step = { say: '分两边看。', do: { type: 'chalk', domain: 'linked', id: 'pair', parts: [
      { id: 'left', kind: 'pane', use: 'circuit', title: '电流' },
      { id: 'source', kind: 'source', a: 'supply', b: 'ground', value: '$voltage' },
      { id: 'load', kind: 'resistor', a: 'supply', b: 'ground', value: 9 },
      { id: 'right', kind: 'pane', use: 'flow', title: '流水线' },
      { id: 'station', kind: 'station', pane: 'right', name: '仓库', service: 2, unit: 's' },
      { id: 'jobs', kind: 'batch', pane: 'right', route: ['station'], count: 3 },
    ], vars: [{ name: 'voltage', min: 1, max: 8, step: 1, value: 2, label: '电压' }] } }
    const keys = ['linked', 'ground', 'supply', 'voltage', 'resistor', 'station', 'left', 'right']
    expect(unsaid(card(...keys, '电流', '流水线', '仓库', '电压'), [part([scene])])).toEqual(keys)
  })

  it('still checks printed labels, prompts and spoken words, including a changed label and ordinary notes', () => {
    const steps: Step[] = [
      { say: '先看车站。', do: { type: 'chalk', id: 'g', domain: 'graph', title: '东区',
        parts: [{ kind: 'vertex', id: 'A', label: '码头' }] } },
      { say: '再加一个。', do: { type: 'revise', target: 'g', title: '西区',
        set: [{ id: 'A', label: '渡口' }], add: [{ kind: 'vertex', id: 'B', label: '广场' }] } },
      { say: '看看要几分钟。', do: { type: 'write', id: 'w', text: '步行' } },
    ]
    expect(unsaid(card('车站', '东区', '码头', '西区', '渡口', '广场', '步行'), [part(steps)])).toEqual([])
    expect(check(steps, card('码头'))[0]).toMatchObject({ step: 1, message: expect.stringContaining('码头') })
    const line: Step = { say: '你觉得呢？', do: { type: 'chalk', id: 'g', domain: 'math',
      parts: [{ id: 'f', kind: 'curve', fn: 'x*x', xLabel: '距离', yLabel: '金额' }], guess: '先猜总价。' } }
    expect(unsaid(card('距离', '金额', '总价', 'curve'), [part([line])])).toEqual(['curve'])
  })
})
