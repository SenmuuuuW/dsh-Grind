/** 真课里挑出来的毛病：树画反了没人拦、字叠字也要导师重写、对的二进制被当成算错、没说出专业词就想不起该画什么。 */
import { describe, expect, it } from 'vitest'
import { checkGrow } from '../../src/model/lecture/scene-check.js'
import { cross, outside, placesOf, rectOf, tagsOf, type ScenePart } from '../../src/model/lecture/scene.js'
import { retold, sideless, undrawnMaterial } from '../../src/model/lecture/undrawn.js'
import { drawingNudge } from '../../src/host/lecture/nudge.js'
import { leaving, pageRun } from '../../src/model/lecture/chalk/kit-runs.js'
import { materialOf } from '../../src/model/lecture/chalk/kit-shelf.js'
import { pipeRun } from '../../src/model/lecture/chalk/kit-wires.js'
import { wrongSums } from '../../src/model/sums/check.js'
import { heapRun, treeRun, walkRun, treeOf } from '../../src/model/lecture/chalk/kit-trees.js'
import type { Element } from '../../src/model/lecture/check.js'
import type { Step } from '../../src/model/lecture/types.js'

const graph = { type: 'chalk', id: 'tree', domain: 'graph', parts: [{ id: 'a', kind: 'vertex', label: '30' }, { id: 'w', kind: 'walk', directed: true, view: 'graph', algorithm: 'none' }] } as unknown as Element

describe('二叉树要用分得出左右的图', () => {
  it('讲左右孩子却拿点线图画，说清楚换哪一样', () => {
    const say = '28 比 25 大，所以它是 25 的右孩子。'
    expect(sideless({ title: '插入 28 之后', steps: [{ say, do: graph }] as Step[], onBoard: new Map() })).toMatch(/no left and right[\s\S]*binary-tree/)
    expect(sideless({ title: '平衡二叉树', steps: [{ say, do: { type: 'revise', target: 'tree', set: [] } }] as unknown as Step[], onBoard: new Map([['tree', graph]]) })).toMatch(/search-tree/)
  })
  it('真的在讲图论就不管', () => {
    expect(sideless({ title: '最短路', steps: [{ say: '从 A 出发，先到最近的 B。', do: graph }] as Step[], onBoard: new Map() })).toBeUndefined()
  })
  it('小的总在左、大的总在右，转完还是', () => {
    for (const { root } of treeRun([50, 30, 70, 20, 40, 35, 45, 60, 80, 10], 'avl')) {
      const order = walkRun(root, 'in').map(({ id }) => Number(id))
      expect(order).toEqual([...order].sort((a, b) => a - b))
    }
    expect(walkRun(treeOf(['A', 'B', 'C', 'D', 'E', '-', 'F']), 'post').map(({ name }) => name).join('')).toBe('DEBFCA')
    const heap = heapRun([4, 10, 3, 5, 1, 8, 7], 'max', 'build', 0).at(-1)!.row
    expect(heap.every((v, i) => i === 0 || v <= heap[Math.floor((i - 1) / 2)]!)).toBe(true)
  })
})

describe('手画的图', () => {
  const words = (id: string, text: string, x: number, y: number): ScenePart => ({ id, is: 'text', text, x, y })
  it('字压着字、压着点、伸出画布，自己挪开，不退给导师', () => {
    const parts: ScenePart[] = [{ id: 'B', is: 'dot', text: 'B', x: 70, y: 60 }, words('base', '梯脚离墙 6 米', 71, 61), words('more', '再往外滑 2 米', 72, 62), words('edge', '梯子顶端往下降了多少', 97, 20)]
    expect(checkGrow([], { add: parts })).toEqual([])
    const places = placesOf(parts), tags = tagsOf(parts, places), at = parts.map((part) => rectOf(part, tags.get(part.id) ?? places.get(part.id)!))
    at.forEach((one, i) => { expect(outside(one)).toBeLessThan(one.w * one.h * 0.04); at.slice(i + 1).forEach((two) => expect(cross(one, two)).toBeLessThan(Math.min(one.w * one.h, two.w * two.h) * 0.12)) })
  })
})

describe('该有图的时候想得起来', () => {
  const plain = (say: string): Step => ({ say })
  const steps = [plain('15 除以 7 余 1，先看 1 号格。'), plain('22 除以 7 也余 1，那一格已经有数了。'), plain('往后找空位。')]
  it('还没说出专业词，按题目也想得起', () => {
    const topic = '哈希表长度是 7，依次放 15、22、8，最后各放在哪'
    expect(undrawnMaterial({ kind: 'lesson', title: '先给 15 找个位置', steps, onBoard: new Map(), topic })?.material.name).toBe('hash-probe')
    expect(undrawnMaterial({ kind: 'lesson', title: '先给 15 找个位置', steps, onBoard: new Map([['tree', graph]]), topic })).toBeUndefined()
    expect(undrawnMaterial({ kind: 'lesson', title: '先给 15 找个位置', steps, onBoard: new Map() })).toBeUndefined()
  })
})

describe('十进制和它的二进制', () => {
  it('相等的不当成算错，不等的照样说', () => {
    expect(wrongSums('128 = 10000000')).toEqual([])
    expect(wrongSums('6.75 = 110.11')).toEqual([])
    expect(wrongSums('129 = 10000000')).toHaveLength(1)
    expect(wrongSums('[1000] = 40')).toEqual([])
    expect(wrongSums('.127 + 1 = .128')).toEqual([])
    expect(wrongSums('.127 + 1 = .129')).toHaveLength(1)
    expect(wrongSums('.5 + .5 = .10')).toHaveLength(1)
  })
})

describe('条件变了，图也要变', () => {
  const pipe = { type: 'chalk', id: 'pipe', domain: 'kit', parts: [{ id: 'm', kind: 'use', of: 'pipeline-steps', count: 2, code: ['lw x1, 0(x2)', 'add x3, x1, x4'] }] } as unknown as Element
  const stalled = { type: 'table', id: 'fixed', rows: [['指令', '1', '2', '3', '4', '5', '6', '7'], ['lw x1, 0(x2)', 'IF', 'ID', 'EX', 'MEM', 'WB', '—', '—'], ['add x3, x1, x4', '—', 'IF', 'ID', '气泡', 'EX', 'MEM', 'WB']] }
  const at = (...steps: unknown[]) => ({ steps: steps as Step[], onBoard: new Map([['pipe', pipe]]) })
  it('拿表格把图抄了一遍，图却没动：说清楚是哪张', () => {
    expect(retold(at({ say: '图上在第 4 拍空出一个位置。', do: stalled, beside: { type: 'show', target: 'pipe' } }))).toMatch(/step 1 .*pipe .*contradict/)
  })
  it('图也跟着改了，或者表格说的是别的，就不管', () => {
    expect(retold(at({ say: '停一拍。', do: { type: 'revise', target: 'pipe', set: [{ id: 'm', stalls: [0, 1] }] } }, { say: '列一下。', do: stalled }))).toBeUndefined()
    expect(retold(at({ say: '比一比。', do: { type: 'table', id: 't', rows: [['办法', '几拍'], ['停一拍', '7'], ['不停', '6']] } }))).toBeUndefined()
  })
  it('前面画过这一样，又拿表格列新情形：请它把图带过来；轮到学习者自己做的不催', () => {
    const steps = [{ say: '换一组数，流水线里 lw 取 60。' }, { say: '照样有数据冒险。', do: { type: 'table', id: 't', rows: [['哪一拍', '做什么'], ['4', '取数']] } }, { say: '第 5 拍才用得上。' }] as unknown as Step[]
    const part = { kind: 'lesson' as const, title: '新的一组数', onBoard: new Map([['pipe', pipe]]) }
    expect(undrawnMaterial({ ...part, steps })?.message).toMatch(/pipe stays behind/)
    expect(undrawnMaterial({ ...part, steps: [...steps.slice(0, 2), { say: '你来填。', do: { type: 'ask', question: '填完它' } }] as unknown as Step[] })).toBeUndefined()
  })
  it('库里有照着这道题画的，几个方框不顶数', () => {
    const boxes = { type: 'diagram', id: 'g', nodes: [{ id: 'a', label: '1000 人', row: 0, col: 0 }, { id: 'b', label: '患病 8 人', row: 1, col: 0 }], edges: [{ from: 'a', to: 'b' }] }
    const steps = [{ say: '1000 人里 8 人患病。', do: boxes }, { say: '没病的有 992 人。' }, { say: '检测出阳性的，有多少真患病？' }] as unknown as Step[]
    expect(undrawnMaterial({ kind: 'lesson', title: '谁会拿到阳性报告', steps, onBoard: new Map(), topic: '贝叶斯公式与阳性预测值' })?.material.name).toBe('flagged-share')
  })
  it('头一段就没图，又有现成的：先说素材，照着他的题填', () => {
    const nudge = drawingNudge(), steps = [{ say: '五件物品按编号放进 7 个格子，编号除以 7 余几就先看几号格。' }, { say: '15 余 1。' }, { say: '放进 1 号格。' }] as Step[]
    expect(nudge('a', { kind: 'lesson', title: '余数决定第一站', steps, onBoard: new Map() }, '线性探测', ['线性探测']).undrawn).toMatch(/hash-probe[\s\S]*"model":"probing"/)
  })
})

describe('一步步走的几样，顺序和位置', () => {
  it('取数之后马上要用：停在执行前面，后一条跟着等', () => {
    expect(pipeRun(5, 3, [0, 1, 0], () => 2)).toEqual([[1, 2, 3, 4, 5], [2, 3, 5, 6, 7], [3, 5, 6, 7, 8]])
    expect(pipeRun(5, 2, [0, 1])).toEqual([[1, 2, 3, 4, 5], [2, 4, 5, 6, 7]])
  })
  it('先换走谁：先进先出命中不挪位，最久没用命中就排到最后', () => {
    const refs = [2, 3, 2, 1, 5, 2, 4, 5, 3, 2, 5, 2], order = (how: string, j: number) => leaving(refs, pageRun(refs, 3, how), j - 1, how)
    expect([order('lru', 3), order('lru', 5), order('lru', 8), order('lru', 12)]).toEqual([[3, 2], [2, 1, 5], [2, 4, 5], [3, 5, 2]])
    expect([order('fifo', 6), order('fifo', 8), order('fifo', 12)]).toEqual([[1, 5, 2], [5, 2, 4], [3, 5, 2]])
  })
  const partsOf = (of: string, more = {}) => materialOf(of)!.parts({ ...Object.fromEntries(Object.entries(materialOf(of)!.inputs).map(([name, { value }]) => [name, value])), ...more } as never, (zh: string) => zh) as unknown as { id: string; text?: string; show?: number }[]
  it('嘴上说 7.6 人，图上不能写 8 人', () => {
    expect(partsOf('flagged-share').filter(({ text }) => text?.includes('{round(n'))).toEqual([])
  })
  it('浮点数的三段一段一段填', () => {
    const shows = Object.fromEntries(partsOf('float-bits').map(({ id, show }) => [id, show]))
    expect([shows['sign'], shows['expo'], shows['frac'], shows['hex0']]).toEqual([2, 3, 4, 5])
  })
})
