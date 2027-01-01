import { expect, it } from 'vitest'
import { conflict, engine } from '../../src/model/lecture/chalk/graph.js'
import { counts } from '../../src/model/lecture/chalk/graph-ask.js'
import { network } from '../../src/model/lecture/chalk/graph-data.js'
import { revise } from '../../src/model/lecture/chalk/state.js'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'

const ask=(text:string,context='')=>({text,context,id:'map',zh:true})
const graph:Chalk={type:'chalk',domain:'graph',example:true,id:'map',parts:[
  ...['L','M','N','P'].map(id=>({kind:'vertex',id})),
  {id:'u',kind:'edge',from:'L',to:'M'},
  {id:'v',kind:'edge',from:'M',to:'N'},
  {id:'w',kind:'edge',from:'N',to:'P'},
]}

it('讨论一对顶点的关系不会限制全图的点数，教师例子仍要满足题设',()=>{
  for(const text of ['数据结构课上，图中两个点只要能从一个走到另一个，就一定相邻吗？',
    '图中一个点能到另一个点就算相邻吗？','2 个顶点之间有一条边才叫相邻吗？',
    'Are 2 vertices reachable if not adjacent?']){
    expect(counts(text),text).toEqual({n:undefined,m:undefined})
    expect(conflict(ask(text),graph),text).toBeUndefined()
  }
  for(const text of ['图中有两个点，它们互相可达吗？','图论里只有这两个点能互相到达。',
    '两个顶点可达就相邻吗？举个仅有 3 个点的例子。','图中两点之间可达，整张图有 2 条边。',
    'Consider a graph with 2 vertices connected by an edge.']){
    expect(conflict(ask(text),graph),text).toBeTruthy()
  }
  expect(counts('图中有 12 个点之间都互通。').n).toBe(12)
  expect(conflict(ask('图中有 4 个顶点、3 条边。两个点能走通就相邻吗？'),graph)).toBeUndefined()
})

it('没有图时，沿同一张图从直达走到换乘，并用矩阵检查两站没有直连',()=>{
  const q=ask('图中两个点只要能从一个走到另一个，就算相邻吗？','数据结构')
  expect(engine.score(q)).toBeGreaterThan(1)
  const plan=engine.plan(q)!
  const start=plan.steps[0]!.do
  if(start.type!=='chalk')throw Error('缺少原图')
  expect(start.example).toBe(true)
  // A one-sentence lesson only uses the first frame of the proposal.
  const {vertices,rows}=network(start)
  const [from,to]=start.focus!.map(id=>vertices.findIndex(v=>v.id===id))
  expect(rows[from!]!.some(e=>e.to===to)).toBe(false)
  expect(rows[from!]!.some(e=>rows[e.to]!.some(b=>b.to===to))).toBe(true)
  let current=start,checked=false
  for(const {do:action,say} of plan.steps.slice(1)){
    if(action.type!=='revise')throw Error('中途换图')
    expect(action.target).toBe(start.id)
    const frame=revise(current,action)
    if(!frame.ok)throw Error(frame.issues.join(' '))
    current=frame.scene
    const g=network(current)
    expect(g.algorithm).toBe('none')
    if(g.view!=='matrix')continue
    const [i,j]=action.focus!.map(id=>g.vertices.findIndex(v=>v.id===id))
    expect(g.rows[i!]!.some(e=>e.to===j)).toBe(false)
    expect(g.rows[i!]!.some(e=>g.rows[e.to]!.some(b=>b.to===j))).toBe(true)
    expect(say).toMatch(/直达/)
    checked=true
  }
  expect(checked).toBe(true)
  const restricted=ask('两个点能走通就算相邻吗？','数据结构，图里只有两个顶点')
  expect(engine.plan(restricted)?.steps).toEqual([])
  expect(conflict(restricted,graph)).toBeTruthy()
  expect(engine.plan(ask('数据结构里，只有两个点。两个点可达就相邻吗？'))?.steps).toEqual([])
  const small=engine.plan(ask('两个点能走通就算相邻吗？','数据结构，图里有三个顶点'))!.steps[0]!.do
  expect(small.type==='chalk'&&network(small).vertices.length).toBe(3)
})

it('不接管位置相邻、非图论语境，也不替换题目明确指定的 BFS',()=>{
  for(const text of ['两个点能互相走到，就算相邻吗？','相邻的座位能走到吗？',
    '平面上两个点能到达就相邻吗？','数组里两个点互相可达就相邻吗？','链表中两个节点能到达就算相邻吗？'])
    expect(engine.score(ask(text)),text).toBe(0)
  const demo=engine.plan(ask('图论里两个顶点可达就相邻吗？用 BFS 举例。'))!.steps[0]!.do
  expect(demo.type==='chalk'&&network(demo).algorithm).toBe('bfs')
})
