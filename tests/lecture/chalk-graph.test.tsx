import {renderToStaticMarkup} from 'react-dom/server'
import {describe,expect,it} from 'vitest'
import {View} from '../../src/client/lecture/chalk/graph.js'
import {cell, network, names} from '../../src/model/lecture/chalk/graph-data.js'
import {frames, pathText} from '../../src/model/lecture/chalk/graph-run.js'
import {finding} from '../../src/model/lecture/chalk/graph-property.js'
import {engine, conflict} from '../../src/model/lecture/chalk/graph.js'
import type {Chalk, Inquiry, Revise} from '../../src/model/lecture/chalk/types.js'

function revision(scene:Chalk,delta:Revise):Chalk{
  expect(delta.target).toBe(scene.id)
  const parts=scene.parts.filter(p=>!delta.drop?.includes(p.id)).map(p=>({...p,...delta.set?.find(s=>s.id===p.id)}))
  return {...scene,parts:[...parts,...(delta.add??[])],at:delta.at??scene.at,guess:undefined,
    focus:delta.focus??scene.focus,vars:delta.vars??scene.vars}
}
const inquiry=(text:string,previous?:Chalk):Inquiry=>({id:'net',text,previous,zh:true,context:''})
function generate(text:string,previous?:Chalk){
  const q=inquiry(text,previous)
  expect(engine.score(q)).toBeGreaterThan(1)
  const p=engine.plan(q)!
  expect(p?.why).toBeUndefined()
  expect(p?.steps.length).toBeGreaterThan(0)
  let scene=previous
  return p.steps.map(({do:action})=>{
    scene=action.type==='chalk'?action:revision(scene!,action)
    expect(engine.check(scene)).toEqual([])
    expect(conflict(q,scene)).toBeUndefined()
    return scene
  })
}
const last=(s:string,before?:Chalk)=>generate(s,before).at(-1)!
function trace(s:Chalk){
  const graph=network(s),all=frames(graph,true),f=all.at(-1)!
  return {graph,all,f,order:names(graph,f.order,' ')}
}
describe('现场构图与接续',()=>{
  it('概念课第一步有图，沿同一组顶点继续连边、切矩阵、看邻接表',()=>{
    const all=generate('数据结构的图结构')
    expect(all[0]!.example).toBe(true)
    const list=all.map(network)
    expect(list[0]!.edges.length).toBeGreaterThan(0)
    expect(list[1]!.edges.length).toBeGreaterThan(list[0]!.edges.length)
    for(const g of list)expect(g.vertices).toEqual(list[0]!.vertices)
    expect(list.map(g=>g.view)).toContain('matrix')
    const pivot=all.find(s=>network(s).view==='matrix')!
    expect(pivot.focus).toEqual(['A','D'])
    expect(cell(network(pivot),0,3).text).toBe('0')
    expect(list.at(-1)!.view).toBe('list')
  })
  it('明示顺序、孤立点与非默认顶点名，图和两种邻接表示引用同一条边',()=>{
    const scene=last('有向图 V={北,东,西,南,中}，E={(北,西),(北,东),(西,南),(东,南)}，从北做 BFS。')
    const {graph,order}=trace(scene)
    expect(scene.example).toBeUndefined()
    expect(order).toBe('北 西 东 南')
    expect(graph.vertices[4]!.name).toBe('中')
    expect(cell(graph,0,2).arcs[0]!.edge).toBe(graph.rows[0]![0]!.edge)
    expect(cell(graph,2,0).text).toBe('0')
    expect(engine.study(scene,true).caption).toContain('中')
  })
  it('按边顺序 BFS 与递归 DFS 的交叉边、退栈、换起点与新邻居',()=>{
    const graph=last('图的顶点为 A、B、C、D、E，边是 AB、AC、BD、CD、CE，从 A 开始 BFS。')
    const old=JSON.stringify(graph)
    const initial=trace(graph)
    expect(initial.order).toBe('A B C D E')
    expect(initial.all.some(s=>s.event==='skip')).toBe(true)
    expect(initial.f.distance).toEqual(['0','1','1','2','2'])
    const dfs=last('改成 DFS 再走一遍',graph)
    expect(trace(dfs).order).toBe('A B D C E')
    expect(trace(dfs).all.some(s=>s.event==='leave'&&s.front.length===1)).toBe(true)
    const start=last('改从 D 开始',dfs)
    expect(trace(start).order).toBe('D B A C E')
    const drop=last('删掉 B-D',start)
    expect(trace(drop).order).toBe('D C A B E')
    const add=last('把 A-E 也加进去',drop)
    expect(trace(add).graph.edges).toHaveLength(5)
    expect(JSON.stringify(graph)).toBe(old)
  })
  it('英文带权题，保留方向与原数，未送入一条虚构的起终点直连边',()=>{
    const graph=last('Directed graph r→u(2), r→v(0), v→u(1), u→t(3). Shortest path from r to t.')
    const current=trace(graph)
    expect(current.graph.edges).toHaveLength(4)
    expect(cell(current.graph,0,2).text).toBe('0')
    expect(cell(current.graph,2,0).text).toBe('·')
    expect(pathText(current.graph,current.f,false)).toBe('r → v → u → t · cost 4')
    const revised=last('Change the weight of r→u to 0.5',graph)
    expect(trace(revised).f.distance.at(-1)).toBe('3.5')
  })
  it('调整权重、反转、删边和恢复可达，原拓扑之外不得补边',()=>{
    const s=last('有向图 S→A(2)、S→B(4)、A→B(1)、B→T(3)，求 S 到 T 的最短路径。')
    const changed=last('把 S 到 B 的权重改成 1.5',s)
    expect(trace(changed).f.distance.at(-1)).toBe('4.5')
    const reverse=last('把 S→A 反过来',changed)
    const gone=last('去掉 S→B',reverse)
    expect(trace(gone).order).toBe('S')
    const added=last('再加一条边 S→T，权重为 1',gone)
    expect(trace(added).f.distance.at(-1)).toBe('1')
    expect(trace(added).order).toBe('S T')
  })
  it('同一无向边只计一次，权重 0 与缺边不同；自环、重边不重复入队',()=>{
    const s=last('无向图 A-B(0)、A-B(2)、A-A(1)、B-C(3)。从 A 开始 BFS。')
    const {graph,order}=trace(s)
    expect(graph.edges).toHaveLength(4)
    expect(cell(graph,0,0).text).toBe('1')
    expect(cell(graph,0,1).text).toBe('0 / 2')
    expect(cell(graph,1,0).text).toBe('0 / 2')
    expect(cell(graph,0,2).text).toBe('·')
    expect(order).toBe('A B C')
    expect(engine.plan(inquiry('删掉 A-B',s))?.why).toBeTruthy()
  })
  it('矩阵、邻接表和点对输入得到相同的边，拒绝非对称的无向矩阵',()=>{
    const matrix=last('有向图邻接矩阵 [[0,1,1],[0,0,1],[0,0,0]]')
    const rows=last('有向图邻接表 1:[2,3] 2:[3] 3:[]')
    const tuples=last('有向图的边是 (1,2)、(1,3)、(2,3)')
    expect(network(matrix).edges).toEqual(network(rows).edges)
    expect(network(matrix).edges).toEqual(network(tuples).edges)
    expect(engine.plan(inquiry('无向图邻接矩阵 [[0,1],[0,0]]'))?.why).toBeTruthy()
  })
  it('小数同距时保留先到达的路线，BFS 不冒充带权最短路',()=>{
    const s=last('带权有向图 p→q(0.1), p→r(0.3), q→r(0.2)。从 p 开始 Dijkstra。')
    const {graph,f}=trace(s)
    expect(f.distance).toEqual(['0','0.1','0.3'])
    expect(f.parent[2]!.from).toBe(0)
    expect(graph.vertices[2]!.name).toBe('r')
    const bfs=last('改用 BFS',s)
    expect(trace(bfs).f.distance[2]).toBe('1')
  })
  it('题设缺失、条件冲突、负权算法越界不能偷用示例，对非图论概念不强加',()=>{
    for(const s of ['带权图 A→B(2)、B→C','有向图 5 个顶点，边 A→B、B→C','有向图 A→B(-1)，Dijkstra 从 A 开始','无向图 A-B，B-C。从 Z 出发 BFS']){
      const p=engine.plan(inquiry(s))
      expect(p?.why,s).toBeTruthy()
      expect(p?.steps,s).toEqual([])
    }
    for(const s of ['二叉树的前序遍历','函数图像','用三角形面积公式','电路里 A→B→C 的电流','工作压力','光子为什么有动量']){
      expect(engine.score(inquiry(s)),s).toBe(0)
    }
  })
  it('只接受原题子图和相符权重，从头到尾允许分步加点',()=>{
    const q=inquiry('有向图 P→Q(3)、P→U(1)、U→R(2)')
    const s=last('有向图 P→Q(3)')
    expect(conflict(q,s)).toBeUndefined()
    expect(conflict(q,last('有向图 Q→P(3)'))).toBeTruthy()
    expect(conflict(q,last('有向图 P→Q(4)'))).toBeTruthy()
    expect(conflict(q,last('有向图 P→Q'))).toContain('3')
    const bare=last('有向图 P→Q。从 P 开始做 Dijkstra。')
    expect(conflict(inquiry('有向图 P→Q(0)。从 P 开始做 Dijkstra。'),bare)).toContain('0')
    expect(conflict(q,last('有向图 P→R(2)'))).toBeTruthy()
    expect(conflict(q,last('无向图 P-Q(3)'))).toBeTruthy()
  })
  it('不改变出发点的口语连边操作，优先级不受“从”字影响',()=>{
    const s=last('无向图 A-B、B-C、C-D。从 C 出发做 BFS。')
    const more=last('增加一条从 A 到 D 的边',s)
    expect(trace(more).graph.start).toBe(2)
    expect(trace(more).graph.edges.at(-1)!.directed).toBe(false)
    const less=last('去掉 B 和 C 之间那条边',more)
    const linked=last('把 A 和 C 连起来',less)
    expect(trace(linked).order).toBe('C D A B')
    expect(trace(linked).graph.edges).toHaveLength(4)
  })
  it('单独声明的权重单位、数字顶点和英文起点，不误解析为顶点声明',()=>{
    const s=last('有向图 U→V=2, V→W=0, U→W=6，U 到 W 的最短距离？')
    const g=trace(s)
    expect(g.order).toBe('U V W')
    expect(g.graph.target).toBe(2)
    const cost=last('有向图：A→B 的花费为 5 元，A→C 的花费为 3 元，B→C 的花费为 0 元。')
    expect(network(cost).unit).toBe('元')
    expect(network(cost).edges.map(e=>e.weight)).toEqual([5,3,0])
    expect(trace(last('An undirected graph with edges (A,B), (A,C), (C,D). Start BFS from C.')).order).toBe('C A D B')
  })
  it('同刻可重播、圈到图元，猜前不渲染访问和路径，揭晓才显示',()=>{
    const s=generate('我想先猜 BFS 会怎样走')[0]!
    const info=engine.study(s,true)
    expect(s.guess).toBeTruthy()
    expect(info.prediction?.choices?.[info.prediction!.value]).toBe('B')
    const draw=(hidden:boolean,at:number)=>renderToStaticMarkup(<View scene={{...s,at}} zh narrow hidden={hidden}/>)
    const picture=draw(true,0)
    expect(picture).toBe(draw(true,info.end!))
    expect(picture).toContain('data-chalk-id="A"')
    expect(picture).not.toMatch(/序号|访问顺序|入队|出队|已定点/)
    expect(draw(false,info.end!)).toContain('访问顺序')
    expect(draw(false,2)).toBe(draw(false,2))
  })
})

describe('改边即重算图的性质，不靠对象名或定稿布局',()=>{
  it('4 个顶点的全部 64 张无向简单图，二分性与直接枚举分组一致。反例必须沿真实边走完奇环',()=>{
    const q=last('无边图')
    const vertices=q.parts.filter(p=>p.kind==='vertex')
    expect(vertices.length).toBe(4)
    const pairs=vertices.flatMap((a,i)=>vertices.slice(i+1).map(b=>({id:a.id+b.id,kind:'edge',from:a.id,to:b.id})))
    for(let mask=0;mask<64;mask++){
      const g=network({...q,parts:[...vertices,...pairs.filter((_,i)=>mask>>i&1),{id:'test',kind:'walk',property:'bipartite'}]})
      const result=finding(g,true)!
      const expected=Array.from({length:16},(_,c)=>c).some(c=>g.edges.every(({u,v})=>((c>>u)^(c>>v))&1))
      expect(!result.cycle).toBe(expected)
      if(result.cycle){
        expect(result.cycle.at(-1)).toBe(result.cycle[0])
        expect(result.cycle.length%2).toBe(0)
        result.cycle.slice(1).forEach((v,i)=>expect(g.rows[result.cycle![i]!]!.some(e=>e.to===v)).toBe(true))
      }
    }
  })
  it('自环的度数、双向可达与拓扑顺序都由当前连边决定',()=>{
    const report=(s:string)=>generate(s).map(scene=>finding(network(scene),true)!)
    const [split,conflict]=report('二分图')
    expect(conflict!.badge).toEqual(split!.badge)
    expect(conflict!.cycle).toEqual([0,1,2,0])
    const [loop,cleared]=report('自环')
    expect(loop!.badge![0]!-cleared!.badge![0]!).toBe(2)
    const [before,after]=report('强连通分量')
    expect(new Set(before!.badge)).toHaveLength(2)
    expect(new Set(after!.badge)).toHaveLength(1)
    const [ordered,cycle]=generate('有向无环图').map(network)
    const pos=finding(ordered!,true)!.badge!
    expect(ordered!.edges.every(e=>pos[e.u]!<pos[e.v]!)).toBe(true)
    expect(finding(cycle!,true)!.cycle).toBeDefined()
    const [tree,other]=report('树和图结构有什么关系')
    expect(tree!.caption).toContain('是树')
    expect(other!.caption).toContain('环')
  })
})
