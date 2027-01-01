import { describe,it,expect } from 'vitest'
import { resolveEdits } from '../../src/host/lecture/board-references.js'
import { takeCues,type Cues } from '../../src/host/lecture/semantic-position.js'
import { TeachArgsSchema } from '../../src/model/lecture/schema.js'
import { counts } from '../../src/model/lecture/chalk/graph-ask.js'
import { frameOf } from '../../src/model/lecture/chalk/graph-run.js'
import { ChalkSchema } from '../../src/model/lecture/chalk-schema.js'

const graph=ChalkSchema.parse({id:'road',type:'chalk',domain:'graph',at:0,parts:[
  ...['N','M','F','V'].map(id=>({id,kind:'vertex'})),
  {id:'north',kind:'edge',from:'N',to:'M'},
  {id:'other',kind:'edge',from:'M',to:'F'},
  {id:'walk',kind:'walk',start:'N',algorithm:'bfs',order:'asc'},
]})
function read(at:unknown,say='看访问顺序。',patch={},fresh=false){
  const cues:Cues=new Map()
  const steps=[...(fresh?[{say:'从 N 出发。',do:graph}]:[]),{say,do:{type:'revise',target:'road',at,...patch}}]
  const input=TeachArgsSchema.parse(takeCues({kind:'lesson',title:'前后顺序',steps},cues))
  const last=resolveEdits(input.steps,fresh?new Map():new Map([[graph.id,graph]]),new Set(),cues).steps.at(-1)?.do
  if(last?.type!=='revise')throw Error('Expected an edit')
  return last.at
}

describe('事件要落在当时那幅图的真实帧上',()=>{
  it('检查走过的反向边不会多算访问。也支持接着前一段改',()=>{
    const {trace}=frameOf(graph,true)
    const third=trace.findIndex(f=>f.order.length===3)
    expect(third).toBeGreaterThan(3)
    expect(read('third')).toBe(third)
    expect(read('visit:3','顺着走。',{},true)).toBe(third)
    expect(read('end')).toBe(trace.length-1)
    expect(read('visit:3','走完了，另一个地方到不了。')).toBe(trace.length-1)
    expect(read('visit:3','刚访问第三个点，走完了吗？')).toBe(third)
    expect(read('visit:2','还没走完。')).not.toBe(trace.length-1)
    expect(read('start')).toBe(0)
    expect(read('3')).toBe(3)
  })
  it('先按变化后的路线计算，再找该事件。不把没到过的点换成最后一帧',()=>{
    expect(()=>read('visit:4')).toThrow('No such event')
    const at=read('visit:4','四个点都能到。',{add:[{kind:'edge',id:'more',from:'F',to:'V'}]})
    expect(at).toBeGreaterThan(read('visit:3')!)
    expect(()=>read('third','这次到第三次出队。')).toThrow('No such event')
    expect(()=>read('settle:2')).toThrow('No such event')
    expect(()=>read('visit:0')).toThrow('No such event')
    expect(()=>read('visit:3','改掉一条连接。',{drop:['other']})).toThrow('No such event')
    expect(()=>read('end','看另一张图。',{target:'unknown'})).toThrow('No such event')
  })
  it('引用一对点不改变原图大小，给了总数仍要核对',()=>{
    expect(counts('遍历顺序相邻的两个顶点一定有边吗？')).toEqual({n:undefined,m:undefined})
    expect(counts('6 个顶点，8 条边，任选两个顶点有直接连接吗？')).toEqual({n:6,m:8})
    expect(counts('Do two consecutive vertices need an edge in a graph with 4 vertices?').n).toBe(4)
    expect(counts('图里有两个顶点和一条边')).toEqual({n:2,m:1})
  })
})
