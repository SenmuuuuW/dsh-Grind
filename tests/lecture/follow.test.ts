/** 图跟着正在讲的那一段走：用到前面的图，就在这一段接一份新的；上面那份留着讲完时的样子。 */
import { describe, expect, it } from 'vitest'

import { deskOf } from '../../src/client/lecture/desk.js'
import { focusOf, foldBoard, idOf, isCopy, pictureOf } from '../../src/client/lecture/fold.js'
import type { Item } from '../../src/client/lecture/fold.js'
import type { Beat } from '../../src/client/lecture/order.js'
import { checkSteps, elementsOf } from '../../src/model/lecture/check.js'
import { stateSummary } from '../../src/model/lecture/guide.js'
import { CALM_MS, unseen } from '../../src/model/lecture/seen.js'
import { cross, endsOf, labelAt, lineNames, placesOf, rectOf } from '../../src/model/lecture/scene.js'
import type { ScenePart } from '../../src/model/lecture/scene.js'
import type { Action, Lecture, Segment } from '../../src/model/lecture/types.js'

type Do = Action | null
const seg = (id: string, actions: Do[], extra: Partial<Segment> = {}): Segment => ({
  v: 1, id, sessionId: 'a', seq: Number(id.slice(1)), kind: 'lesson', title: id, createdAt: '', steps: actions.map((action) => (action ? { say: '。', do: action } : { say: '。' })), ...extra,
})
const beatsOf = (...segments: Segment[]): Beat[] => segments.flatMap((segment) => segment.steps.map((step, index): Beat => ({ segment, step, index, key: `${segment.id}:${index}` }) as unknown as Beat))
const fold = (...segments: Segment[]) => foldBoard(beatsOf(...segments))
const plane: Action = { type: 'plane', id: 'p', vectors: [{ name: 'v', x: 2, y: 1 }] }
const add = (name: string, extra: object = { x: 1, y: 2 }): Action => ({ type: 'vector', target: 'p', name, ...extra } as Action)
const note = (id: string, text = '一句'): Action => ({ type: 'write', id, text })
const names = (item: Item | undefined): string[] => (item?.kind === 'plane' ? item.moves.flatMap(({ action }) => (action.type === 'vector' ? [action.name] : [])) : [])

describe('这一段用到前面的图', () => {
  const [one, two, three] = fold(seg('s1', [plane, add('w')]), seg('s2', [note('n1'), add('u')]), seg('s3', [note('n2')]))
  it('一开头就接一份过来，已经画好，摆在这一段最前面', () => {
    expect(two!.items.map((item) => [idOf(item), isCopy(item)])).toEqual([['p', true], ['n1', false]])
    expect(two!.items[0]).toMatchObject({ at: 's2:1', beat: -1 })
  })
  it('新的往下画，上面那份停在讲完时的样子', () => {
    expect(names(two!.items[0])).toEqual(['w', 'u'])
    expect(names(one!.items[0])).toEqual(['w'])
  })
  it('先要看的那张一开头就摆好；别的讲到了才接，落在正讲的地方', () => {
    const other: Action = { type: 'plane', id: 'q', vectors: [{ name: 'a', x: 1, y: 1 }] }
    const beats = beatsOf(seg('s1', [plane, other, note('n')]), seg('s2', [note('n1'), add('u'), note('n2'), { type: 'show', target: 'q' }]), seg('s3', [{ ...other, id: 'new' }, note('n3'), { type: 'show', target: 'p' }]))
    const ids = (upTo: number, at: number) => foldBoard(beats.slice(0, upTo))[at]!.items.map(idOf)
    expect(ids(4, 1)).toEqual(['p', 'n1'])
    expect(ids(7, 1)).toEqual(['p', 'n1', 'n2', 'q'])
    // 先画了新的：旧的那张等讲到再接
    expect(ids(8, 2)).toEqual(['new'])
    expect(ids(10, 2)).toEqual(['new', 'n3', 'p'])
  })
  it('用不到的那一段不接', () => { expect(three!.items.map(idOf)).toEqual(['n2']) })
  it('同一段里画的就接着画，不再多一份', () => { expect(fold(seg('s1', [plane, add('w'), add('u')]))[0]!.items).toHaveLength(1) })
  it('隔了好几段，接的是最新的样子', () => {
    const groups = fold(seg('s1', [plane]), seg('s2', [add('w')]), seg('s3', [note('n')]), seg('s4', [add('u')]))
    expect(names(groups[3]!.items[0])).toEqual(['w', 'u'])
    expect(names(groups[1]!.items[0])).toEqual(['w'])
  })
  it('讲到这一段只退回开头，也看得见图；眼睛先看接过来的那一份', () => {
    const beats = beatsOf(seg('s1', [plane]), seg('s2', [null, add('u')]))
    const groups = foldBoard(beats.slice(0, 2))
    expect(names(groups[1]!.items[0])).toEqual([])
    expect(focusOf(groups, beats, 1)).toBe('s2:1')
    expect(focusOf(foldBoard(beats), beats, 2)).toBe('s2:1')
  })
})

describe('滚动时带着哪张图', () => {
  const kinds = new Set(['plane', 'table'])
  const table: Action = { type: 'table', id: 't', rows: [['月份', '钱'], ['1', '3']] }
  const beats = beatsOf(seg('s1', [plane, note('n1')]), seg('s2', [note('n2'), table, note('n3'), add('w'), note('n4')]), seg('s3', [note('n5')]))
  const at = (active: number) => pictureOf(foldBoard(beats.slice(0, active + 1)), beats, active, kinds)
  it('这一段里最近动过的那张；还没动过就是接过来的；一张都没有就不带', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map(at)).toEqual(['s1:0', 's1:0', undefined, 's2:1', 's2:1', 's2:3', 's2:3', undefined])
  })
})

describe('接过来的时候', () => {
  it('点亮的格子不带过来，填好的数带过来', () => {
    const table: Action = { type: 'table', id: 't', rows: [['月份', '钱'], ['1', '']] }
    const groups = fold(seg('s1', [table, { type: 'fill', target: 't', row: 2, col: 2, values: ['30'] }, { type: 'light', target: 't', rows: [2] } as Action]), seg('s2', [{ type: 'show', target: 't' }]))
    const copy = groups[1]!.items[0]
    expect(copy?.kind === 'table' && copy.changes.map(({ action }) => action.type)).toEqual(['fill'])
  })
  it('插话里多画的不带回课里；课后面要拿它来拼，才借过来', () => {
    const answer = seg('s2', [add('x'), add('y')], { kind: 'answer', anchor: 's1:0' })
    const [, said, plain] = fold(seg('s1', [plane]), answer, seg('s3', [add('u')]))
    expect(names(said!.items[0])).toEqual(['x', 'y'])
    expect(names(plain!.items[0])).toEqual(['u'])
    expect(names(fold(seg('s1', [plane]), answer, seg('s3', [add('u', { combo: [{ of: 'x', by: 2 }] })]))[2]!.items[0])).toEqual(['x', 'u'])
  })
  it('讲错了要划掉，每一份都划', () => {
    const groups = fold(seg('s1', [plane]), seg('s2', [add('u')]), seg('s3', [{ type: 'cross', target: 'p' }]))
    expect(groups.flatMap(({ items }) => items).map(({ crossed }) => crossed)).toEqual([2, 2, 2])
  })
  it('回看时同一张图只摆一次，用画得最全的那份', () => {
    const desk = deskOf(fold(seg('s1', [plane, note('a', '茶 90 度')]), seg('s2', [add('w')]), seg('s3', [add('u')])))
    expect(desk!.pictures.map((item) => names(item))).toEqual([['w', 'u']])
  })
})

describe('把旧图再摆一次', () => {
  const run = (target: string) => checkSteps({ kind: 'lesson', steps: [{ say: '再看一眼。', do: { type: 'show', target } }], onBoard: elementsOf([seg('s1', [plane])]), checkTex: () => null })
  it('板上有的才能摆', () => {
    expect(run('p')).toEqual([])
    expect(run('zzz')).toHaveLength(1)
  })
  it('导师看得到坐标平面现在有哪几支箭头', () => {
    const lecture = { v: 1, sessionId: 'a', topic: '向量', locale: 'zh', createdAt: '' } as Lecture
    const segments = [seg('s1', [plane, add('w')])]
    expect(stateSummary({ lecture, segments })).toContain('On the board: nothing')
    expect(stateSummary({ lecture: { ...lecture, cursor: { segmentId: 's1', step: 1 } }, segments })).toMatch(/v.*2.*1.*w.*1.*2/s)
  })
})

describe('一整段没有东西看', () => {
  const words = seg('s2', [note('a'), note('b'), null, note('c')]).steps
  const onBoard = elementsOf([seg('s1', [plane, note('n')])])
  it('提醒导师，并告诉它现成的有哪几张', () => {
    expect(unseen({ kind: 'lesson', steps: words, onBoard })).toMatch(/p \(plane\)/)
    expect(unseen({ kind: 'lesson', steps: words, onBoard: new Map() })).toMatch(/only words and formulas/)
  })
  it('画了新的、接着画旧的、再摆一次，都算有', () => {
    for (const action of [plane, add('u'), { type: 'show', target: 'p' } as Action]) expect(unseen({ kind: 'lesson', steps: [...words, { say: '。', do: action }], onBoard })).toBeUndefined()
    expect(unseen({ kind: 'lesson', steps: [...words, { say: '。', do: { type: 'show', target: 'n' } }], onBoard })).toBeDefined()
  })
  it('回答、收尾、两三句的小段不问', () => {
    expect(unseen({ kind: 'answer', steps: words, onBoard })).toBeUndefined()
    expect(unseen({ kind: 'lesson', steps: words, last: true, onBoard })).toBeUndefined()
    expect(unseen({ kind: 'lesson', steps: words.slice(0, 3), onBoard })).toBeUndefined()
  })
  it('等学习者快没得听了才放过去', () => { expect(CALM_MS).toBeGreaterThanOrEqual(60_000) })
})

describe('主图里线上的字', () => {
  const box = (id: string, x: number, y: number): ScenePart => ({ id, is: 'box', x, y, text: id })
  const line: ScenePart = { id: 'l', is: 'line', from: '甲', to: '乙', text: '约好了' }
  const at = (parts: ScenePart[]) => { const places = placesOf(parts); return { spot: labelAt(endsOf(line, parts, places)!, '约好了', parts, places), places } }
  it('没有东西挡着就在正中间', () => { const { spot } = at([box('甲', 10, 35), box('乙', 90, 35), line]); expect(spot.x).toBeCloseTo(50); expect(spot.y).toBeCloseTo(35) })
  it('中间有个方框：挪开，不压在它上面', () => {
    const middle = box('丙', 50, 35)
    const { spot, places } = at([box('甲', 10, 35), box('乙', 90, 35), middle, line])
    const [a, b] = [rectOf(middle, places.get('丙')!), rectOf({ id: '', is: 'text', text: '约好了' }, spot)]
    expect(Math.max(a.x, b.x) >= Math.min(a.x + a.w, b.x + b.w) || Math.max(a.y, b.y) >= Math.min(a.y + a.h, b.y + b.h)).toBe(true)
  })
  it('两个箭头挨着，字不压在一起，也不伸到画布外面', () => {
    const parts: ScenePart[] = [{ id: '乙', is: 'dot', x: 11, y: 37, text: '乙' }, { id: 'one', is: 'line', x: 11, y: 31, x2: 16.4, y2: 31, arrow: true, text: '乙：最少' }, { id: 'two', is: 'line', x: 11, y: 37, x2: 1, y2: 37, arrow: true, text: '乙：相对地球向外' }]
    const names = lineNames(parts, placesOf(parts), 5)
    const [one, two] = [names.get('one')!, names.get('two')!]
    expect(two.x).toBeGreaterThanOrEqual(0)
    expect(cross(one, two)).toBeLessThan(0.5)
  })
  it('线太短：字写到旁边，线还看得见', () => { const { spot } = at([box('甲', 40, 35), box('乙', 58, 35), line]); expect(Math.abs(spot.y - 35)).toBeGreaterThan(2) })
})

describe('窄板子：图底下写满了字，再讲到它就在眼前重摆一张', () => {
  const long = note('n1', '一\n二\n三\n四\n五')
  const ask = (question: string): Action => ({ type: 'ask', question } as Action)
  const narrow = (...actions: Do[]) => foldBoard(beatsOf(seg('s1', actions)), undefined, false, true)[0]!.items
  it('上面那张停在原来的样子，新添的画在下面这张；眼睛跟到下面', () => {
    const beats = beatsOf(seg('s1', [plane, long, add('w'), ask('它朝哪边？')]))
    const groups = foldBoard(beats, undefined, false, true)
    expect(groups[0]!.items.map(({ kind, at }) => [kind, at])).toEqual([['plane', 's1:0'], ['write', 's1:1'], ['plane', 's1:2'], ['ask', 's1:3']])
    expect(groups[0]!.items.filter(({ kind }) => kind === 'plane').map(names)).toEqual([[], ['w']])
    expect(focusOf(groups, beats, 2)).toBe('s1:2')
    expect(pictureOf(groups, beats, 3, new Set(['plane']))).toBe('s1:2')
  })
  it('底下只有一两行，还看得见，就接着在原图上画', () => {
    expect(narrow(plane, note('n1'), add('w')).map(({ kind }) => kind)).toEqual(['plane', 'write'])
  })
  it('题目说到「图上」，图也跟到题的上面', () => {
    expect(narrow(plane, long, ask('图上哪个箭头更长？')).map(({ kind }) => kind)).toEqual(['plane', 'write', 'plane', 'ask'])
    expect(narrow(plane, long, ask('2 加 3 等于几？')).map(({ kind }) => kind)).toEqual(['plane', 'write', 'ask'])
  })
  it('中间只有两行推导，加上题卡一屏就装不下了，也跟下来；题卡小、装得下的不重摆', () => {
    const work: Action = { type: 'derive', id: 'd', lines: [{ tex: '\\int_{-2}^{2}(x^3-4x)\\,dx' }, { tex: '=\\frac{0}{1}=0' }] } as Action
    const big = { ...ask('要得到图上两瓣的总面积，怎么做？'), options: ['以 x=0 为界分两段，每段都用该段上方减下方，再相加', '从 −2 直接积到 2，把所得定积分的值取绝对值', '以 x=0 为界分两段，两段都算 x³−4x，再把两个值相加'] } as Action
    expect(narrow(plane, work, big).map(({ kind }) => kind)).toEqual(['plane', 'derive', 'plane', 'ask'])
    expect(narrow(plane, work, ask('图上哪个更长？')).map(({ kind }) => kind)).toEqual(['plane', 'derive', 'ask'])
    expect(narrow(plane, big).map(({ kind }) => kind)).toEqual(['plane', 'ask'])
  })
  it('没说「图上」，但问的就是图里那两条曲线，也跟下来；问别的不跟', () => {
    const plot: Action = { type: 'plot', id: 'g', fn: 'x^3', xMin: -1, xMax: 1, label: '新题' } as Action
    const line: Action = { type: 'curve', target: 'g', fn: 'x' } as Action
    expect(narrow(plot, line, long, ask('求曲线 $y=x^3$ 与直线 $y=x$ 围成的两块面积之和。')).map(({ kind }) => kind)).toEqual(['plot', 'write', 'plot', 'ask'])
    expect(narrow(plot, line, long, ask('奇函数在对称区间上的积分是多少？')).map(({ kind }) => kind)).toEqual(['plot', 'write', 'ask'])
  })
  it('问的是「这个电路」，现画的电路图也跟下来', () => {
    const circuit = { parts: [{ id: 'U1', kind: 'opamp', a: 'B4', b: 'B2', c: 'C3' }], wires: [], ends: [] }
    const steps = (question: string): Do[] => [{ type: 'schematic', id: 'amp', circuit } as unknown as Do, { type: 'write', id: 'w', text: '输入加在同相端' } as Do, { type: 'term', id: 't', word: '同相放大器', def: '输入加在同相端的放大电路' } as Do,
      { type: 'ask', question, options: ['约 8.0 V：和输出端近似同电位', '约 0 V：经 Rg 接地', '约 0.08 V：只有两端之差', '约 0.80 V：两端几乎相等'] } as Do]
    expect(narrow(...steps('这个电路工作在线性区。反相端电压最接近多少？')).map(({ kind }) => kind)).toEqual(['schematic', 'write', 'term', 'schematic', 'ask'])
    expect(narrow(...steps('虚短说的是什么？')).map(({ kind }) => kind)).toEqual(['schematic', 'write', 'term', 'ask'])
  })
  it('宽板子上图一直在旁边，不重摆', () => {
    expect(fold(seg('s1', [plane, long, add('w')]))[0]!.items).toHaveLength(2)
  })
})

it('上一段最后摆的表，下一段接着填：挪下来用同一张，不留两张一样的；中间隔了别的，或者是会改样子的图，照旧接一份新的', () => {
  const table: Action = { type: 'table', id: 't', rows: [['第几轮', '1', '2'], ['窗口', '?', '?']] }
  const fill: Action = { type: 'fill', target: 't', row: 1, col: 2, values: ['2'] }
  const [one, two] = fold(seg('s1', [note('n1'), table]), seg('s2', [note('n2'), fill]))
  expect(one!.items.map(idOf)).toEqual(['n1'])
  expect(two!.items.map(idOf)).toEqual(['t', 'n2'])
  expect(two!.items[0]).toMatchObject({ at: 's1:1', kind: 'table' })
  const beats = beatsOf(seg('s1', [note('n1'), table]), seg('s2', [note('n2'), fill]))
  expect(focusOf(foldBoard(beats), beats, 3)).toBe('s1:1')
  const [before, after] = fold(seg('s1', [table, note('n1')]), seg('s2', [fill]))
  expect([before!.items.length, after!.items[0]!.at]).toEqual([2, 's2:0'])
  const [drawn, again] = fold(seg('s1', [note('n1'), plane]), seg('s2', [add('u')]))
  expect([idOf(drawn!.items[1]!), idOf(again!.items[0]!)]).toEqual(['p', 'p'])
})
