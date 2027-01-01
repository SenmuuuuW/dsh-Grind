import { expect,it } from 'vitest'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'
import { engine,conflict } from '../../src/model/lecture/chalk/graph.js'
import { parseQuestion } from '../../src/model/lecture/chalk/graph-ask.js'

const edges=['AB','AC','BD','CD']
const previous:Chalk={type:'chalk',domain:'graph',id:'road',at:2,parts:[
  ...['A','B','C','D'].map(id=>({kind:'vertex',id})),
  ...edges.map(id=>({kind:'edge',id,from:id[0]!,to:id[1]!})),
  {kind:'walk',id:'walk',directed:true,view:'graph',algorithm:'bfs',start:'A',order:'asc'},
]}
const ask=(text:string)=>({id:'next',text,previous,context:'',zh:true})
const links=(text:string)=>parseQuestion(text).links.map(l=>l.a+l.b)

it('复述访问次序不会把相邻出现的点连起来，也不拒绝原图',()=>{
  for(const text of [
    '图上 BFS 的顺序是 A→B→C→D。B 和 C 一定相邻吗？',
    '广度优先遍历的结果：A→B→C→D，B 和 C 一定相邻吗？',
    'BFS 先访问 A→B→C→D，为什么？',
    '深度优先的序列为 A→B→D→C。',
    'BFS 遍历的顺序为：A→B→C→D。',
    'DFS order is A -> B -> D -> C.',
  ]){
    expect(links(text),text).toEqual([])
    expect(engine.plan(ask(text))?.steps[0],text).toBeUndefined()
    expect(conflict(ask(text),previous),text).toBeUndefined()
  }
})

it('题给的边、邻接表、后续真正要删的边都保留，访问序列不充当起终点',()=>{
  expect(links('有向图 A→B，A→C，B→D，C→D。BFS 的顺序为 A→B→C→D。')).toEqual(edges)
  expect(links('BFS 的邻接表 A:[B,C], B:[D], C:[D], D:[]')).toEqual(edges)
  expect(links('BFS 顺序按邻接表 A→B，A→C，B→D，C→D。')).toEqual(edges)
  const edit=engine.plan(ask('BFS 的结果是 A→B→C→D，再删 A→C。'))?.steps[0]?.do
  expect(edit).toMatchObject({type:'revise',drop:['AC']})
  expect(edit).not.toHaveProperty('set')
})

it('明确说不删、不反向，保留当前播放位置，只指向原边',()=>{
  for(const text of [
    '如果 A→C 不删，BFS 的顺序会变吗？',
    '如果 A→C 不反向，BFS 的顺序会变吗？',
    '不删 A→C，还是从 A 做 BFS。',
    '那我不把 A→C 翻转呢？',
    'A→C 不用翻过来，BFS 从 A 起。',
    'BFS 的顺序是 A→B→C→D，A→C 不去掉。',
  ]){
    expect(engine.plan(ask(text))?.steps[0]?.do,text).toEqual({type:'revise',target:'road',at:2,focus:['AC']})
    expect(conflict(ask(text),previous),text).toBeUndefined()
  }
  expect(engine.plan(ask('不删 A→C，也不反向 A→B。'))?.steps[0]).toBeUndefined()
})

it('肯定的删边和反向仍执行，访问顺序改成 A、B、D',()=>{
  for(const [verb,patch] of [['删掉',{drop:['AC']}],['反向',{set:[{id:'AC',from:'C',to:'A'}]}]] as const){
    const q=ask('如果 A→C '+verb+'，BFS 的顺序会变吗？')
    const plan=engine.plan(q)
    expect(plan?.steps[0]?.do).toMatchObject({type:'revise',...patch})
    expect(plan?.steps.at(-1)?.say).toContain('A、B、D')
    expect(conflict(q,previous)).toBeTruthy()
  }
})
