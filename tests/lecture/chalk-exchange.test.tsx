import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Chalk, Inquiry, Part } from '../../src/model/lecture/chalk/types.js'
import { conflict, engine } from '../../src/model/lecture/chalk/exchange.js'
import { revise } from '../../src/model/lecture/chalk/exchange-change.js'
import { compute, frame } from '../../src/model/lecture/chalk/exchange-model.js'
import { eq, ONE, plus, rational, value } from '../../src/model/lecture/chalk/exchange-number.js'
import { View } from '../../src/client/lecture/chalk/exchange.js'

const ride='每期甲站有25%的车去乙站，乙站有10%回到甲站。开始甲站80辆，乙站20辆。3期后乙站有多少？'
const monthly='A=80，B=20，每月 A→B 25%，B→A 10%，3 个月后 B 有多少？'
const probability='马尔可夫链 P=[[0.8,0.2],[0.3,0.7]]，初始分布 (1,0)，第 3 步在状态 2 的概率？'
function q(text:string,previous?:Chalk):Inquiry{return {text,id:'mix',zh:true,context:'',previous}}
function lecture(text:string) {
  const proposal=engine.plan(q(text))
  const first=proposal?.steps[0]?.do
  if(!proposal||first?.type!=='chalk')throw Error(text+' '+proposal?.why)
  expect(engine.check(first)).toEqual([])
  expect(first.at).toBe(0)
  const study=engine.study(first,true)
  let at=0
  expect(proposal.steps.length).toBeLessThanOrEqual(5)
  for(const draft of proposal.steps.slice(1)){
    if(draft.do.type!=='revise')throw Error('New scene during the same example')
    expect(draft.do.target).toBe(first.id)
    expect(draft.do.at!).toBeGreaterThan(at)
    at=draft.do.at!
  }
  expect(at).toBe(study.end)
  return first
}
function follow(b:Chalk,text:string){
  const proposal=engine.plan(q(text,b)),step=proposal?.steps[0]
  if(step?.do.type!=='revise')throw Error(text+' '+proposal?.why)
  expect(step.do.target).toBe(b.id)
  const {next}=revise(b,step.do)
  return {next:{...next,at:step.do.at},a:compute(next),op:step.do,say:step.say}
}
type Edge=[number,number,string|number]
function make(start:(string|number)[],edges:Edge[],steps=5,mode='probability'):Chalk{
  const parts:Part[]=start.map((amount,i)=>({id:'p'+i,kind:'pool',amount}))
  for(const [k,[i,j,rate]] of edges.entries())parts.push({kind:'move',id:'edge'+k,from:'p'+i,to:'p'+j,rate})
  parts.push({id:'run',kind:'run',steps,mode,ask:'limit'})
  return {type:'chalk',id:'chain',domain:'exchange',parts}
}
function last(b:Chalk){return compute(b).finish.map(value)}
describe('Exchange · each period starts from one distribution',()=>{
  it('uses the starting amounts in both directions, never turning new arrivals around',()=>{
    const b=lecture(ride),a=compute(b)
    expect(a.unit).toBe('period')
    expect(a.measure).toBe('辆')
    expect(a.target).toBe(1)
    expect(a.history.map(r=>r.map(value))).toEqual([[80,20],[62,38],[50.3,49.7],[42.695,57.305]])
    expect(frame(a,1).cells.map(row=>row.map(value))).toEqual([[60,20],[2,18]])
    expect(frame(a,1).phase).toBe('depart')
    expect(frame(a,1).shown).toBe(0)
    expect(frame(a,2).shown).toBe(1)
    expect(frame(a,2).dst.map(value)).toEqual([62,38])
    expect(engine.study(b,true).prediction).toMatchObject({value:57.305,unit:'辆'})
    const swapped={...b,parts:[...b.parts].reverse()}
    expect(last(swapped)).toEqual([57.305,42.695])
    expect(compute(b).result.mean.map(rational)).toEqual(['200/7','500/7'])
  })
  it('checks every split and every arrival, including exact thirds and long horizons',()=>{
    const b=make([1,0,0,0],[[0,1,'1/3'],[0,2,'2/3'],[1,0,.2],[1,3,.8],[2,3,.25],[3,2,.6]],240)
    const a=compute(b)
    for(const t of [1,2,4,15,16,78,479,480]){
      const f=frame(a,t)
      expect(eq(plus(f.src),ONE)).toBe(true)
      expect(eq(plus(f.dst),ONE)).toBe(true)
      for(const s of a.states){
        expect(eq(plus(f.cells[s.index]!),f.src[s.index]!)).toBe(true)
        expect(eq(plus(f.cells.map(row=>row[s.index]!)),f.dst[s.index]!)).toBe(true)
      }
    }
    expect(a.finish.every(x=>Number.isFinite(value(x)))).toBe(true)
    const revisit=engine.study({...b,at:78},true)
    engine.study(b,false)
    expect(engine.study({...b,at:78},true)).toEqual(revisit)
  })
  it('reads row matrices and explicit column matrices without silently transposing',()=>{
    const b=lecture(probability)
    expect(last(b)).toEqual([.65,.35])
    expect(engine.study(b,true).prediction?.value).toBe(.35)
    const column=lecture('列随机矩阵 P=[[0.8,0.3],[0.2,0.7]]，初始分布 (1,0)，3 步后')
    expect(last(column)).toEqual(last(b))
    expect(engine.plan(q('转移矩阵 P=[[0.8,0.3],[0.2,0.7]]，初始分布 (1,0)，3 步后'))?.why).toContain('按行')
    const third=lecture('马尔可夫链 P=[[1/2,1/2],[1/3,2/3]]，初始(1,0)，第 2 步')
    expect(compute(third).finish.map(rational)).toEqual(['5/12','7/12'])
    const en=lecture('Given states A, B. Initially in A. Every step A sends 20% to B and B sends 40% to A. After 4 steps?')
    expect(last(en)).toEqual([.6752,.3248])
    expect(engine.study({...en,at:8},false).caption).toContain('receives')
  })
  it('keeps names, direction, stated total and quantity units',()=>{
    const b=lecture('甲乙两地共100万人，甲地有60万人，乙地有40万人，每年甲地10%迁到乙地，乙地20%迁到甲地，3年后呢？')
    const a=compute(b)
    expect(a.states.map(s=>s.name)).toEqual(['甲地','乙地'])
    expect(a.measure).toBe('万人')
    expect(last(b)).toEqual([64.38,35.62])
    expect(last(lecture('一共 100 人，初始甲有 60 人，每期甲到乙 10%，乙到甲 20%。2 期后？'))).toEqual([63.4,36.6])
    expect(engine.plan(q(ride.replace('开始','一共 101 辆，开始')))?.why).toContain('总量')
    expect(engine.plan(q(ride.replace('20辆','20人')))?.why).toContain('单位')
    const w=lecture('状态顺序是 晴、雨，转移矩阵P=[[.8,.2],[.3,.7]]。初始在晴，3步后雨的概率是多少？')
    expect(compute(w).states.map(s=>s.name)).toEqual(['晴','雨'])
    expect(compute(w).target).toBe(1)
  })
  it('distinguishes a stationary start, an alternating start and convergence',()=>{
    const edges:Edge[]=[[0,1,1],[1,0,1]]
    const alternating=compute(make([1,0],edges))
    expect(alternating.result.mean.map(value)).toEqual([.5,.5])
    expect(alternating.result.period).toBe(2)
    expect(alternating.result.fixed).toBe(false)
    expect(alternating.finish.map(value)).toEqual([0,1])
    const fixed=compute(make([.5,.5],edges))
    expect(fixed.result.fixed).toBe(true)
    expect(fixed.result.period).toBe(1)
    expect(fixed.result.groups[0]?.period).toBe(2)
    expect(compute(make([1,0],[[0,1,.999],[1,0,.999]])).result.period).toBe(1)
    expect(compute(make([1,0,0],[[0,1,1],[1,2,1],[2,0,1]])).result.period).toBe(3)
  })
  it('accounts for entry phases through transient states and inaccessible cycles',()=>{
    const cycle:Edge[]=[[1,2,1],[2,1,1]]
    const even=compute(make([1,0,0],[[0,1,.25],[0,2,.25],...cycle]))
    expect(even.result.period).toBe(1)
    expect(even.result.mean.map(value)).toEqual([0,.5,.5])
    expect(even.result.fixed).toBe(false)
    const uneven=compute(make([1,0,0],[[0,1,.5],...cycle]))
    expect(uneven.result.period).toBe(2)
    expect(uneven.result.mean.map(value)).toEqual([0,.5,.5])
    const none=compute(make([1,0,0],cycle))
    expect(none.result.fixed).toBe(true)
    expect(none.result.period).toBe(1)
    const classes=compute(make([1,0,0],[[0,1,.2],[0,2,.3]]))
    expect(classes.result.mean.map(rational)).toEqual(['0','2/5','3/5'])
    expect(classes.result.groups.length).toBe(2)
  })
  it('solves a balance problem from the matrix alone without inventing starting values',()=>{
    const b=lecture('转移矩阵 P = (0.8,0.2;0.3,0.7)，长期平稳分布')
    const a=compute(b)
    expect(a.onlySteady).toBe(true)
    expect(a.result.mean.map(value)).toEqual([.6,.4])
    expect(a.end).toBe(1)
    expect(b.example).toBeUndefined()
    expect(engine.study({...b,at:1},true).caption).toContain('P(1) = 0.6')
    const free=lecture('转移矩阵 P=[[1,0],[0,1]]，有没有唯一平稳分布？')
    expect(compute(free).result.groups.length).toBe(2)
    expect(engine.study(free,true).prediction?.value).toBe(1)
    expect(engine.plan(q('转移矩阵 [[0.8,0.2],[0.3,0.7]]，第4步'))?.why).toContain('初始')
  })
  it('revises rates, direction, links and horizons in place',()=>{
    const b=lecture(monthly)
    expect(follow(b,'把 A 到 B 改成 50%').a.finish.map(value)).toEqual([20.72,79.28])
    expect(follow(b,'A 到 B 的比例翻倍').a.finish.map(value)).toEqual([20.72,79.28])
    const no=follow(b,'删掉 A→B')
    expect(no.a.finish.map(value)).toEqual([85.42,14.58])
    const back=follow(no.next,'增加 A→B 25%')
    expect(back.a.finish.map(value)).toEqual(last(b))
    expect(follow(b,'交换方向 A→B').a.finish.map(value)).toEqual([73.7825,26.2175])
    expect(follow(b,'改初始分布为（20，80）').a.finish.map(value)).toEqual([26.2175,73.7825])
    expect(follow(b,'看第 2 个月').op.at).toBe(4)
    expect(follow({...b,at:6},'再过 2 个月').a.steps).toBe(5)
    expect(engine.plan(q('看第 2 年',b))?.why).toContain('单位')
    expect(last(b)).toEqual([42.695,57.305])
    const tri=lecture('马尔可夫链 A→B 0.4，B→C 0.2，初始在 A，4 步后')
    const moved=follow(tri,'把 A→B 改成 A→C')
    expect(moved.a.matrix[0]?.map(value)).toEqual([.6,0,.4])
  })
  it('preserves bound variables and validates the whole outgoing row',()=>{
    const b=lecture(monthly)
    b.parts.find(p=>p.id==='e1_2')!.rate='$u'
    b.vars=[{name:'u',min:0,max:.8,value:.25,step:.1}]
    const action=follow(b,'A→B 改为 0.375')
    expect(action.op.vars?.[0]?.value).toBe(.375)
    expect(action.op.set).toBeUndefined()
    expect(b.parts.find(p=>p.id==='e1_2')?.rate).toBe('$u')
    expect(engine.plan(q('A→B 改成95%',b))?.why).toContain('共享变量')
    const tri=lecture('马尔可夫链 A→B 0.4，B→C 0.2，初始在 A，4 步后')
    expect(engine.plan(q('增加 A→C 65%',tri))?.why).toContain('超过 100%')
  })
  it('rejects invalid shares, duplicate pairs, unknown endpoints and impossible period counts',()=>{
    for(const b of [make([1,0,0],[[0,1,.7],[0,2,.30000000000000004]]),make([1,0],[[0,1,1.1]]),
      make([1,0],[[0,1,-.1]]),make([1,0],[[0,1,.2],[0,1,.2]]),make([1,0],[[0,2,.2]]),
      make([1,0],[[1,1,.2]]),make([.7,.2],[]),make([1,0],[],241),make([1,0],[],2.5),make([0,0],[],5,'count')])
      expect(engine.check(b).length).toBeGreaterThan(0)
    expect(engine.check(make([1,0,0],[[0,1,.7],[0,2,.3]]))).toEqual([])
    expect(engine.check(make([1,0],[],0))).toEqual([])
    expect(frame(compute(make([1,0],[],0))).phase).toBe('inputs')
  })
  it('compares known rates, names, units and counts but allows correct partial work',()=>{
    const b=lecture(monthly)
    expect(conflict(q(monthly),b)).toBeUndefined()
    expect(conflict(q(monthly),follow(b,'A 到 B 改成 50%').next)).toContain('方向')
    expect(conflict(q(monthly),follow(b,'把 B 初始改成30').next)).toContain('初始')
    expect(conflict(q(monthly),follow(b,'删除 A→B').next)).toBeUndefined()
    expect(conflict(q(monthly),{...b,parts:b.parts.map(p=>p.kind==='run'?{...p,unit:'月'}:p)})).toBeUndefined()
    expect(conflict(q(monthly),{...b,parts:b.parts.map(p=>p.kind==='run'?{...p,unit:'年'}:p)})).toContain('单位')
  })
  it('marks examples, excludes other subjects and hides derived values before a prediction',()=>{
    for(const s of ['马尔可夫链','什么是平稳分布？','两个岛之间的人口迁移','三状态马尔可夫链'])expect(lecture(s).example).toBe(true)
    for(const s of ['马尔可夫决策过程','连续时间马尔可夫链','隐马尔可夫模型','图论的邻接矩阵','排队等待','状态转移矩阵只要定义','转移学习','状态转移方程'])expect(engine.score(q(s))).toBe(0)
    const b=lecture(ride)
    const show=(hidden:boolean)=>renderToStaticMarkup(<View scene={{...b,at:6}} hidden={hidden} narrow zh predict={()=>{}}/>)
    const masked=show(true).replace(/<style>[\s\S]*?<\/style>/g,'')
    expect(masked).toContain('25%')
    expect(masked).toContain('data-chalk-id="e1_2"')
    expect(masked).not.toContain('57.305')
    expect(masked).not.toContain('75%')
    expect(show(false)).toContain('57.305')
    expect(engine.study(JSON.parse(JSON.stringify(b)) as Chalk,true)).toEqual(engine.study(b,true))
  })
})
