import {describe,expect,it} from 'vitest'
import type {Chalk,Inquiry,Part} from '../../src/model/lecture/chalk/types.js'
import {conflict,engine} from '../../src/model/lecture/chalk/linkage.js'
import {deg,dot,machine,norm,sub,tau} from '../../src/model/lecture/chalk/linkage-machine.js'
import {driveExtent,path} from '../../src/model/lecture/chalk/linkage-path.js'
import {pose} from '../../src/model/lecture/chalk/linkage-solve.js'
import {preview} from '../../src/model/lecture/chalk/linkage-change.js'

function scene(parts:Part[],at=0):Chalk{return {type:'chalk',domain:'linkage',id:'model',parts,at}}
function q(text:string,previous?:Chalk,context=''):Inquiry{return {id:'new',text,context,previous,zh:/[\u4e00-\u9fff]/.test(text)}}
function draft(question:Inquiry){
  const plan=engine.plan(question)
  expect(plan?.why).toBeUndefined()
  let s=question.previous
  for(const step of plan!.steps){
    s=step.do.type==='chalk'?step.do:preview(s!,step.do)
    expect(engine.check(s)).toEqual([])
    expect(conflict(question,s)).toBeUndefined()
  }
  return s!
}

describe('fixed axes and attached pins',()=>{
  it('keeps opposite contact velocities equal and teeth phased across a full clockwise sweep',()=>{
    const m=machine(scene([{id:'A',kind:'gear',teeth:17,module:1.25,rpm:-90},
      {id:'B',kind:'gear',mesh:'A',bearing:52,teeth:43}]))
    const [a,b]=m.gears
    expect(norm(sub(a!.p,b!.p))).toBeCloseTo(37.5)
    expect(a!.r*a!.gain+b!.r*b!.gain).toBeCloseTo(0)
    for(const t of [0,.13,.5,.923,1]){
      const x=pose(m,t)
      const sum=((52*deg-x.states.get('A')!.angle!)*17+(232*deg-x.states.get('B')!.angle!)*43)/tau
      expect(sum-Math.floor(sum)).toBeCloseTo(.5,10)
      expect(x.reading).toBeCloseTo(90*17/43)
    }
  })
  it('uses named shafts, an added mesh reverses direction, idler size cancels',()=>{
    const original=draft(q('A轮18齿，B轮42齿，A顺时针120转/分钟，B转得多快？'))
    expect(pose(machine(original)).reading).toBeCloseTo(120*18/42)
    const swapped=draft(q('把B换成36齿',original))
    const inserted=draft(q('在两者之间加一个27齿的惰轮',swapped))
    const modified=draft(q('改中间轮为24齿',inserted))
    for(const s of [inserted,modified]){
      expect(pose(machine(s)).reading).toBeCloseTo(-60)
      expect(machine(s).output.id).toBe('B')
    }
    expect(pose(machine(draft(q('去掉惰轮',modified)))).reading).toBeCloseTo(60)
    expect(pose(machine(original)).reading).toBeCloseTo(120*18/42)
  })
  it('distinguishes a compound train from an idler chain and reverses a named input',()=>{
    const m=machine(draft(q('A 有16齿，B有40齿，C有12齿，D有36齿，A与B啮合，B与C同轴，C与D啮合，A逆时针180 rpm。')))
    expect(m.gears[1]!.p).toEqual(m.gears[2]!.p)
    expect(m.gears[1]!.gain).toBe(m.gears[2]!.gain)
    expect(pose(m).reading).toBeCloseTo(24)
    const reversed=machine(draft(q('A 轮 20 齿，B 轮 50 齿，B 顺时针 240 rpm，A 多快？')))
    expect(reversed.source.id).toBe('B')
    expect(pose(reversed).reading).toBeCloseTo(600)
    const eng=machine(draft(q('A 24-tooth gear drives a 60-tooth gear through a 36-tooth idler. The input spins at 150 rpm clockwise.')))
    expect(eng.gears.map(g=>g.z)).toEqual([24,36,60])
    expect(pose(eng).reading).toBeCloseTo(-60)
  })
  it('combines a gear output and a crank with dimensioned bearings',()=>{
    const s=draft(q('20 齿齿轮驱动 40 齿轮，模数2 mm，带动半径 10 mm 的曲柄，连杆长 45 mm，导轨偏置 7 mm，滑块位置？'))
    const m=machine(s),p=pose(m,.5)
    expect(m.gears.at(-1)!.p).toEqual({x:60,y:0})
    expect(p.states.get('P1')!.p).toEqual({x:60,y:-10})
    expect(p.reading).toBeCloseTo(Math.sqrt(45**2-17**2))
  })
  it('rejects inconsistent centres, unknown scale in mixed geometry, cycles and mismatched modules',()=>{
    const input={id:'A',kind:'gear',teeth:21,module:1}
    const test:Part[][]=[
      [input,{id:'B',kind:'gear',mesh:'A',teeth:31,x:0,y:10}],
      [input,{id:'B',kind:'gear',mesh:'A',teeth:31,module:2}],
      [{...input,module:undefined},{id:'pin',kind:'crank',base:'A',r:4}],
      [{...input,mesh:'B'},{id:'B',kind:'gear',mesh:'A',teeth:31}],
      [input,{id:'P',kind:'crank',base:'Q',r:9}],
      [{...input,teeth:21.1}],[{...input,extra:1}],
    ]
    for(const parts of test)expect(engine.check(scene(parts))).not.toEqual([])
  })
})

describe('circle-line and circle-circle closures',()=>{
  const rocker:Part[]=[{id:'K',kind:'crank',r:3,rpm:60},{id:'S',kind:'slider',a:'K',r:5}]
  it('computes both assemblies and differentiates the constraints with signed rpm',()=>{
    for(const branch of [-1,1]){
      for(const rpm of [-60,60]){
        const m=machine(scene([{...rocker[0]!,rpm},{...rocker[1]!,branch},{id:'t',kind:'trace',of:'S',value:'speed'}]))
        const p=pose(m,.25)
        expect(p.output?.travel).toBeCloseTo(4*branch)
        expect(p.reading).toBeCloseTo(-3*tau)
        const dt=1e-6
        const v=(pose(m,.137+dt).output!.travel!-pose(m,.137-dt).output!.travel!)/(2*dt)
        expect(pose(m,.137).reading).toBeCloseTo(v,6)
      }
    }
  })
  it('has exact offset extrema without slowing or snapping the input clock to events',()=>{
    const s=draft(q('曲柄长20 mm，连杆长70 mm，偏置量8 mm，转速60 rpm，曲柄滑块的行程多大？'))
    const m=machine(s),r=path(m)
    if(m.output.kind!=='slider')throw Error('wrong output')
    const reach=driveExtent(m,m.output)!
    expect(reach.stroke).toBeCloseTo(Math.sqrt(90**2-8**2)-Math.sqrt(50**2-8**2))
    const ends=r.marks.filter(k=>k.what==='dead')
    expect(ends.length).toBe(2)
    const extremes=ends.map(k=>pose(m,k.fraction).output!)
    expect(Math.abs(extremes[1]!.travel!-extremes[0]!.travel!)).toBeCloseTo(reach.stroke)
    for(const p of extremes)expect(p.rate).toBe(0)
    for(const at of [0,1,37,68,119,120]){
      const frame=machine({...s,at})
      expect(frame.end).toBe(120)
      expect(pose(frame).input/deg).toBeCloseTo(3*at,10)
    }
  })
  it('leaves impossible angles empty, and does not assign zero velocity at tangency',()=>{
    const m=machine(scene([{...rocker[0]!,r:6},{...rocker[1]!,r:3}]))
    expect(pose(m,.25).output).toBeUndefined()
    expect(pose(m,.25).stops[0]!.distance).toBeCloseTo(6)
    const contact=pose(m,1/12).output!
    expect(contact.singular).toBe(true)
    expect(contact.rate).toBeUndefined()
    expect(path(m).marks.filter(k=>k.what==='singular')).toHaveLength(4)
    expect(path(m).blocked).toBe(true)
    expect(pose(m,.5)).toEqual(pose(machine(scene(m.ordered.map(x=>x.part),60))))
  })
  it('supports an off-centre tracer driving a second slider without per-frame coordinates',()=>{
    const chain=machine(scene([{id:'K',kind:'crank',r:20},{id:'D',kind:'pivot',x:65,y:0},
      {id:'C',kind:'joint',a:'K',b:'D',ra:55,rb:40},{id:'tip',kind:'point',a:'K',b:'C',fraction:.36,offset:8},
      {id:'S',kind:'slider',a:'tip',angle:17,r:75}]))
    for(const t of [0,.03,.2,.56,.72,.81,1]){
      const p=pose(chain,t),a=p.states.get('K')!,b=p.states.get('D')!,c=p.states.get('C')!,tip=p.states.get('tip')!
      expect(norm(sub(a.p,c.p))).toBeCloseTo(55)
      expect(norm(sub(b.p,c.p))).toBeCloseTo(40)
      expect(dot(sub(a.p,c.p),sub(a.v!,c.v!))).toBeCloseTo(0,8)
      expect(dot(sub(c.p,b.p),c.v!)).toBeCloseTo(0,8)
      expect(dot(sub(tip.p,a.p),sub(c.p,a.p))/55**2).toBeCloseTo(.36)
      expect(norm(sub(tip.p,p.output!.p))).toBeCloseTo(75)
      expect(dot(sub(tip.p,p.output!.p),sub(tip.v!,p.output!.v!))).toBeCloseTo(0,8)
    }
  })
  it('distinguishes coincident, disjoint and tangent constraints',()=>{
    for(const [x,reason] of [[3,'underdetermined'],[3.5,'near'],[4,undefined],[10,'far'],[8,undefined]] as const){
      const m=machine(scene([rocker[0]!,{id:'D',kind:'pivot',x,y:0},{id:'B',kind:'joint',a:'K',b:'D',ra:3,rb:x===3?3:2}]))
      expect(pose(m).stops[0]?.reason).toBe(reason)
      if(!reason)expect(pose(m).output?.singular).toBe(true)
    }
  })
})

describe('teaching and follow-ups',()=>{
  it('marks invented illustrations, binds given conditions and uses context only to disambiguate',()=>{
    const concept=draft(q('曲柄摇杆机构'))
    expect(concept.example).toBe(true)
    const question=q('导轨偏置 8 mm，曲柄角 40°',undefined,'曲柄滑块，曲柄长 24 mm，连杆长 60 mm')
    const s=draft(question)
    expect(s.example).toBeUndefined()
    expect(pose(machine(s)).input/deg).toBeCloseTo(40)
    expect(conflict(question,{...s,parts:s.parts.map(p=>p.kind==='slider'?{...p,y:5}:p)})).toContain('偏置')
    expect(conflict(question,{...s,parts:s.parts.map(p=>p.kind==='slider'?{...p,y:18}:p.kind==='pivot'?{...p,y:10}:p)})).toBeUndefined()
    const k=draft(q('A slider-crank with crank radius 25 mm, rod length 75 mm, offset 8 mm, input angle 60 degrees.'))
    expect(pose(machine(k)).input/deg).toBeCloseTo(60)
  })
  it('revises a real component and keeps the old symbolic binding, angle and dimensions',()=>{
    const s=draft(q('曲柄滑块，曲柄长 28 mm，连杆长 70 mm，输入角 90°'))
    const source:Chalk={...s,vars:[{name:'len',min:15,max:75,step:5,value:70}],
      parts:s.parts.map(p=>p.kind==='slider'?{...p,r:'$len'}:p)}
    const change=engine.plan(q('把连杆改成 63 mm',source))!.steps[0]!.do
    expect(change).toMatchObject({type:'revise',target:s.id,vars:[{name:'len',value:63}]})
    const changed=draft(q('把连杆改成 63 mm',source))
    expect(pose(machine(changed)).reading).toBeCloseTo(Math.sqrt(63**2-28**2))
    const shifted=draft(q('如果导轨向上偏置10 mm呢？',changed))
    expect(pose(machine(shifted)).reading).toBeCloseTo(Math.sqrt(63**2-18**2))
    const marked=draft(q('看一下连杆中点的轨迹',shifted))
    expect(pose(machine(marked)).output!.p.y).toBeCloseTo(19)
    expect(source.parts.at(-1)!.r).toBe('$len')
  })
  it('associates named lengths in their stated order and detects a changed ground',()=>{
    const question=q('四杆机构，机架、曲柄、连杆、摇杆长度分别为65、20、55、40')
    const s=draft(question),m=machine(s)
    expect(m.byId.get('D')).toMatchObject({p:{x:65}})
    expect(m.output).toMatchObject({ra:55,rb:40})
    expect(conflict(question,{...s,parts:s.parts.map(p=>p.id==='D'?{...p,x:64}:p)})).toContain('固定')
    expect(conflict(question,{...s,parts:s.parts.filter(p=>p.kind!=='joint')})).toBeUndefined()
  })
  it('reads rotations per minute, distinguishes input angles and keeps prediction frames meaningful',()=>{
    const train=draft(q('齿轮 A、B 的齿数分别是 15 和 45，A 每分钟转 90 转。B 多快？'))
    expect(pose(machine(train)).reading).toBeCloseTo(-30)
    const guess=draft(q('先猜，齿轮A 20齿，B 50齿，A 转动时 B 会转几圈'))
    expect(engine.study(guess,true).prediction?.value).toBeCloseTo(-.4)
    expect(engine.plan(q('曲柄半径30mm，连杆长100mm，连杆和曲柄成90°时滑块位置？'))?.why).toContain('夹角')
  })
  it('refuses ambiguous conditions, physically unsupported questions and unrelated meanings',()=>{
    for(const text of ['曲柄滑块曲柄长12毫米，偏置3毫米','曲柄长2 cm，连杆长28 mm，曲柄滑块',
      '四杆机构长度分别为12、25、36、38','齿条推动齿轮','行星齿轮的传动比','齿轮有18齿，另一个轮与它啮合']){
      const result=engine.plan(q(text))
      expect(result?.steps,text).toEqual([])
      expect(result?.why,text).toBeTruthy()
    }
    for(const text of ['游戏摇杆','齿轮油','gear shift','16齿的牙齿','齿轮传动只要文字'])
      expect(engine.score(q(text))).toBe(0)
  })
})
