import { expect, it } from 'vitest'

import { resolveEdits } from '../../src/host/lecture/board-references.js'
import { takeCues, type Cues } from '../../src/host/lecture/semantic-position.js'
import { CardSchema, TeachArgsSchema } from '../../src/model/lecture/schema.js'
import { unshown } from '../../src/model/lecture/seen.js'
import type { Step } from '../../src/model/lecture/types.js'

const drawing = (id = 'rail') => ({type:'chalk', domain:'graph', id, at:0, parts:[
  ...['P','Q','R','U','W'].map(id => ({kind:'vertex', id})),
  {kind:'edge', id:'pq', from:'P', to:'Q'},
  {kind:'edge', id:'qr', from:'Q', to:'R'},
  {kind:'edge', id:'uw', from:'U', to:'W'},
]})
const walk = (algorithm:string, start:string, target = 'rail') =>
  ({type:'revise', target, add:[{kind:'walk', id:'travel', algorithm, start}], at:0})
const move = (at:string | number, target = 'rail') => ({type:'revise', target, at})
const one = {what:'从 P 出发，依次访问 P、Q、R', with:'graph walk', id:'travel', at:'visit:3'}
const two = {what:'换成从 U 出发，沿边只能再到 W', with:'graph walk', id:'travel', at:'visit:2'}
const card = {want:'沿边能去哪？', stuck:'以为能走完全图', because:'没有路连到另一块', try:'换起点', words:[], see:[one,two]}

function replay(...actions: unknown[]) {
  const cues:Cues = new Map()
  const draft = {kind:'lesson', title:'能到哪一站', card, steps:actions.map(doIt => ({say:'沿边走。', do:doIt}))}
  const input = TeachArgsSchema.parse(takeCues(draft,cues))
  return resolveEdits(input.steps,new Map(),new Set(),cues).steps
}
const pending = (steps:Step[], ...see:typeof one[]) =>
  unshown(CardSchema.parse({...card,see}), [{steps:steps.slice(0,2)},{steps:steps.slice(2)}], () => false)

it('认图号和图内唯一的 walk 号，换起点后复算。先前走过两站不算从另一起点走完', () => {
  const path = replay(drawing(), walk('bfs','P'), move('visit:2'), move('visit:3'),
    {...move(0),set:[{id:'travel',start:'U'}]}, move('visit:2'))
  expect(path[3]?.do).toMatchObject({at:5}) // 已走过的回边不算第三站
  expect(pending(path.slice(0,3),one,two)).toEqual([one,two])
  expect(pending(path.slice(0,5),one,two)).toEqual([two])
  expect(pending(path,one,two,{...two,with:'chalk',id:'rail'})).toEqual([])
  const unreachable = {...two,at:'visit:3'}
  expect(pending(path,unreachable)).toEqual([unreachable])
  expect(() => replay(drawing(),walk('bfs','U'),move('visit:3'))).toThrow('No such event')
})

it('改算法和起点的同一步按改后图定位。DFS 访问和确定距离分开核对', () => {
  const steps = replay(drawing(),walk('bfs','P'),{...move('visit:2'),set:[{id:'travel',start:'U',algorithm:'dfs'}]})
  expect(steps[2]?.do).toMatchObject({at:1})
  const wrong = {...two,what:'BFS 从 U 出发'}
  const settled = {...two,at:'settle:2'}
  expect(pending(steps,two,settled,wrong)).toEqual([settled,wrong])
  const route = replay(drawing(),walk('dijkstra','U'),move(2),move('settle:2'))
  expect(pending(route.slice(0,-1),settled)).toEqual([settled]) // 暂定
  expect(pending(route,settled,two)).toEqual([two])
})

it('不把普通帧、未定位的同名部件或已撤销的段落当成演示', () => {
  const steps = replay(drawing(),walk('bfs','P'),move(3),move('end'))
  expect(pending(steps,one)).toEqual([one])
  const done={...one,what:'从 P 出发，U 和 W 到不了'}
  expect(pending(steps,done)).toEqual([])
  expect(pending(steps,{...done,at:'visit:2'})).toHaveLength(1)
  const same = replay(drawing(),walk('bfs','P'),move('visit:3'),drawing('ferry'),walk('bfs','U','ferry'))
  const missing = {...one,id:'other'}
  expect(pending(same,one,{...one,id:'rail'},missing)).toEqual([one,missing])
  expect(unshown(card,[{steps:same.slice(0,3),dropped:true}],() => false)).toEqual(card.see)
})

it('冒号只放行图的访问、确定距离事件。其它画法和编号沿用原约束', () => {
  for (const change of [{at:'visit:0'},{at:'visit:03'},{at:'step:3'},{at:'settle:5x'},{with:'roundtrip'},{id:'visit:3'}]) {
    expect(CardSchema.safeParse({...card,see:[{...one,...change}]}).success).toBe(false)
  }
  expect(CardSchema.safeParse({...card,see:[{...one,at:'sent',with:'roundtrip'}]}).success).toBe(true)
})
