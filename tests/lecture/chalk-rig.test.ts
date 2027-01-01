import {describe,expect,it} from 'vitest'
import type {Chalk,Inquiry,Part} from '../../src/model/lecture/chalk/types.js'
import {engine,conflict} from '../../src/model/lecture/chalk/rig.js'
import {preview,update} from '../../src/model/lecture/chalk/rig-edit.js'
import {dot,sub} from '../../src/model/lecture/chalk/rig-geo.js'
import {reading,solve} from '../../src/model/lecture/chalk/rig-solve.js'

const point=(id:string,x:number,y=0):Part=>({id,kind:'point',x,y})
const body:Part[]=[point('A',0),point('B',6),{id:'AB',kind:'beam',from:'A',to:'B'}]
const pin:Part={id:'L',kind:'pin',at:'A'},roller:Part={id:'R',kind:'roller',at:'B'}
const p:Part={id:'P',kind:'point',on:'AB',d:2}
const F:Part={id:'F',kind:'load',at:'P',value:90}
const beam:Part[]=[...body,p,pin,roller,F]
const rig=(parts:Part[],config:Partial<Part>={}):Chalk=>({
  type:'chalk',id:'table',domain:'rig',parts:[{id:'config',kind:'setup',...config},...parts],
})
const ask=(text:string,previous?:Chalk,context=''):Inquiry=>({text,id:'live',context,zh:/[\u4e00-\u9fff]/.test(text),previous})
function topic(text:string,previous?:Chalk,context=''){
  const proposal=engine.plan(ask(text,previous,context))
  expect(proposal?.why,text).toBeUndefined()
  expect(proposal?.steps.length,text).toBeGreaterThan(0)
  const first=proposal!.steps[0]!.do
  const scene=first.type==='chalk'?first:preview(previous!,first)
  expect(engine.check(scene),text).toEqual([])
  return {...scene,at:solve(scene).end}
}
const result=(text:string,previous?:Chalk)=>reading(solve(topic(text,previous)))?.value

describe('a cut through one rigid body',()=>{
  it('computes a perpendicular, preserving the signed moment anywhere on a line of action',()=>{
    for(const shift of [-4,0,3]){
      const r=solve(rig([point('O',0),point('P',3+10*shift,4-6*shift),
        {id:'F',kind:'force',at:'P',fx:10,fy:-6}]))
      const a=r.loads[0]!
      expect(a.m).toBe(-58)
      expect(a.offset).toBeCloseTo(58/Math.sqrt(136))
      expect(dot(sub(a.foot!,r.origin),a.force)).toBeCloseTo(0,10)
      expect(a.foot!.x).toBeCloseTo(58*6/136)
      expect(a.foot!.y).toBeCloseTo(58*10/136)
    }
    const through=solve(rig([...body,{id:'H',kind:'force',at:'B',to:'A',value:56}],{ask:'arm'}))
    expect(reading(through)?.value).toBe(0)
    expect(through.total.m).toBe(0)
  })
  it('keeps the force and moment equations balanced when the reference point is changed',()=>{
    for(const [about,expected] of [['A',-180],['B',360],['P',0]] as const){
      const r=solve(rig(beam,{about}))
      expect(r.total.m).toBe(expected)
      expect(r.solution.answers.map(a=>a.value)).toEqual([0,60,30])
      expect(r.solution.answers.reduce((s,a)=>s+a.force.m,r.total.m)).toBeCloseTo(0)
    }
    const f=solve(rig([...body,{id:'H',kind:'fixed',at:'A'},
      {id:'fx',kind:'force',at:'B',fx:4,fy:-3},{id:'c',kind:'couple',at:'B',value:2}]))
    expect(f.solution.answers.map(x=>x.value)).toEqual([-4,3,16])
  })
  it('handles rigidly joined arms, nonvertical rollers, arbitrary cable anchors and compression springs',()=>{
    const elbow=solve(rig([...body,point('C',6,2),{id:'BC',kind:'rod',from:'B',to:'C'},
      {id:'f',kind:'force',at:'C',value:6,angle:0},pin,{...roller,angle:45}]))
    expect(elbow.total.m).toBe(-12)
    expect(elbow.result!.value).toBeCloseTo(2*Math.sqrt(2))
    const rope=solve(rig([...body,point('C',0,8),pin,{id:'T',kind:'cable',from:'B',to:'C'},p,F]))
    expect(rope.result!.value).toBeCloseTo(37.5)
    expect(rope.result!.force.force.x).toBeCloseTo(-22.5)
    const spring=solve(rig([...body,point('C',6,2),{id:'K',kind:'spring',from:'B',to:'C',k:4,rest:3}]))
    expect(spring.loads[0]!.delta).toBe(-1)
    expect(spring.total.m).toBe(-24)
  })
  it('places the resultant of a distributed load at the actual centroid in either orientation',()=>{
    for(const reverse of [true,false]){
      const q={id:'D',kind:'distributed',from:reverse?'B':'A',to:reverse?'A':'B',w:reverse?6:0,w2:reverse?0:6}
      const r=solve(rig([...body,pin,roller,q]))
      expect(r.loads[0]!.a.x).toBe(4)
      expect(r.total.m).toBe(-72)
      expect(r.result!.value).toBe(12)
    }
    const uniform=solve(rig([...body,pin,roller,{id:'D',kind:'distributed',from:'A',to:'B',w:3.6}]))
    expect(uniform.result!.value).toBeCloseTo(10.8)
  })
  it('does not invent tension, normal reactions or a unique answer for inadmissible arrangements',()=>{
    const bad=[...body,pin,p,{...F,angle:90}]
    const rope={id:'T',kind:'cable',from:'B',to:'C'}
    for(const [parts,status] of [
      [[...bad,roller],'lift'],[[...bad,point('C',0,4),rope],'slack'],[bad,'inconsistent'],
      [[...beam,{id:'Q',kind:'pin',at:'P'}],'indeterminate'],
      [[...body,pin,{...F,at:'A'}],'under'],
    ] as [Part[],string][]){
      const r=solve(rig(parts))
      expect(r.solution.status).toBe(status)
      if(status!=='under')expect(r.solution.answers).toEqual([])
    }
    const noContact=solve(rig([...body,pin,roller,{...F,at:'A'}]))
    expect(noContact.result!.value).toBe(0)
  })
  it('rejects dangling, disconnected, contradictory or impossible inputs and replays shared quantities',()=>{
    for(const parts of [
      [...body,{...F,at:'Z'}],[...body,{...p,d:-1}],[...body,{...p,d:7}],
      [...body,{...p,d:1,t:.5}],[...body,{...F,at:'B',fx:3,fy:7}],[...body,{...F,at:'B',value:-2}],
      [...body,{id:'Z',kind:'point',on:'CB',t:.5},{id:'CB',kind:'beam',from:'Z',to:'B'}],
      [...body,point('C',0,1),point('D',6,1),{id:'CD',kind:'beam',from:'C',to:'D'}],
      [...body,{id:'w',kind:'weight',at:'B',mass:-1,g:10}],
    ])expect(engine.check(rig(parts)).length).toBeGreaterThan(0)
    const raw={...rig([...body,pin,roller,{...p,d:'$d'},F]),vars:[{name:'d',min:0,max:6,value:2,step:.5}]}
    const revised=preview(raw,update(raw,{set:[{id:'P',d:1.25}]}))
    expect(revised.parts.find(x=>x.id==='P')?.d).toBe('$d')
    expect(reading(solve(revised))?.value).toBe(18.75)
    expect(reading(solve(raw))?.value).toBe(30)
    expect(engine.study(JSON.parse(JSON.stringify(revised)) as Chalk,false)).toEqual(engine.study(revised,false))
    expect(()=>update(raw,{set:[{id:'P',d:9}]})).toThrow()
  })
})

describe('lesson binding, language changes and conditions',()=>{
  const stem='简支梁长 6 m，距左端 2 m 处有向下的 90 N 集中力，两端反力各是多少？'
  it('starts with physical givens, saves exact units, and uses examples only with no data',()=>{
    const noInput=engine.plan(ask('力臂为什么是垂直距离'))!
    expect(noInput.steps.length).toBeGreaterThan(1)
    const scene=noInput.steps[0]!.do as Chalk
    expect(scene.example).toBe(true)
    expect(scene.at).toBe(1)
    expect(noInput.steps[0]!.say).toContain('例子')
    expect(solve(topic(stem)).source.example).toBeUndefined()
    expect(result(stem)).toBe(30)
    expect(result('6 m simply supported beam with a 24 kN downward load 2 m from left end. Find support reactions')).toBe(8)
    const mixed=solve(topic('梁长6米，简支，在距左端200厘米处挂30牛，距右端1米处再挂60牛，求反力'))
    expect(mixed.result!.value).toBe(60)
    expect(mixed.loads.map(a=>a.a.x)).toEqual([2,5])
    expect(result('简支梁 AB 长 8 m，距 A 3 m 处悬挂 20 kg，g=10 N/kg，求支座反力')).toBe(75)
    expect(result('简支梁全长8m，全跨均布载荷为 3 kN/m，求支座反力')).toBe(12)
    expect(result('梁长6m，左端铰支，右端滚支，中点一竖直向下荷载2kN，逆时针力偶1kN·m，求支反力')).toBeCloseTo(5/6)
    expect(result('悬臂梁长2m，固定左端，右端竖直向下40N，求固定端力矩')).toBe(80)
    expect(result('关于原点求力矩，作用点P(3,4)m，力F=(10,-6)N')).toBe(-58)
    expect(result('一根长4m的轻杆，右端受与杆成30°的10N向右上的力，求绕左端的力矩')).toBeCloseTo(20)
    expect(result('杆长 2m，末端施加大小为10N，与杆夹角30度的力，求力臂')).toBeCloseTo(1)
    expect(result('梁长 3m，左端铰接，右端用拉索连到左端正上方4m，中点挂重12N，求拉索张力')).toBeCloseTo(7.5)
    expect(result('杠杆支点左侧20厘米挂30牛，右侧40厘米要多大的力平衡？')).toBeCloseTo(15)
    expect(result('两个挂点相距13cm，弹簧原长10cm，劲度系数20N/m')).toBeCloseTo(.6)
    expect(result('求力矩，O(1,1)m，A(3,4)m，F=(4,5)N')).toBe(-2)
    expect(result('简支梁长 8 m，距右端 2 m 处向下 150 N，求左端反力')).toBeCloseTo(37.5)
    expect(solve(topic('为什么是这个力臂',undefined,stem)).total.m).toBe(-180)
  })
  it('separates a loaded region from a point load and keeps the indicated end of the beam',()=>{
    const mixed=solve(topic('长 6m 的简支梁，左边4m均布载荷2kN/m，右端施加4kN竖直向下力'))
    expect(mixed.loads.map(x=>[x.a.x,x.force.y])).toEqual([[2,-8],[6,-4]])
    expect(mixed.result!.value).toBeCloseTo(40/6)
    expect(result('简支梁 4m，左半跨 8 kN/m 均布，求支反力')).toBe(4)
    expect(result('简支梁 4m，右半跨 8 kN/m 均布，求支反力')).toBe(12)
    expect(result('长 4m 的简支梁上有从 0 到 6 kN/m 的三角形分布荷载，求支反力')).toBe(8)
    expect(result('一根水平杆长2m，右端受到沿杆方向的20N力，力臂多长')).toBe(0)
    expect(result('求力矩，力作用于 (2, -3) m，力分量 Fx=6N, Fy=2N')).toBe(22)
    expect(engine.plan(ask('6m 简支梁 从左到右均布 30 kN/m 载荷，最大弯矩是多少'))?.why).toBeTruthy()
  })
  it('uses a cable direction without pretending to know the anchor location or cable length',()=>{
    const a=solve(topic('一根水平杆长4m 左端铰支，右端用向左上方与杆成30°的拉索，杆端吊重100N，求张力'))
    expect(a.result!.value).toBeCloseTo(200)
    expect(a.result!.channel.b).toBeUndefined()
    expect(a.result!.force.force.y).toBeCloseTo(100)
    expect(engine.plan(ask('一根水平杆长4m 左端铰支，右端拉索与杆成30°，杆端吊重100N，求张力'))?.why).toBeTruthy()
    const b=solve(topic('一根2m长的水平杆左端铰支，右端受一个竖直向下的10N力，求绕左端的力矩'))
    expect(b.end).toBe(2)
    expect(reading(b)!.value).toBe(-20)
    expect(result('水平杆长2m，右端受10N的力，斜向下与杆成30°，求力矩大小')).toBeCloseTo(10)
  })
  it('keeps the scene when moving, rotating, adding and dropping loads',()=>{
    const a=topic(stem)
    expect(result('移到离右端1米的位置',a)).toBe(75)
    expect(result('改成120N',a)).toBe(40)
    expect(result('如果绕B点算呢',a)).toBe(30)
    expect(solve(topic('绕 B 点取矩',a)).origin.id).toBe('B')
    expect(solve(topic('方向反过来',a)).solution.status).toBe('lift')
    const b=topic('距右端1m再加一个向下的30N',a)
    expect(solve(b).loads).toHaveLength(2)
    expect(result('将第二个力改为15N',b)).toBe(42.5)
    expect(result('去掉F1',b)).toBe(25)
    expect(result('改成120N',a)).toBe(40)
    expect(solve(a).loads).toHaveLength(1)
    expect(engine.plan(ask('移到距左端8m',a))?.why).toBeTruthy()
  })
  it('accepts a correct subset, rejects a changed force or pivot and avoids guessing unsupported inputs',()=>{
    const original=topic(stem)
    const partial={...original,parts:original.parts.filter(p=>p.kind==='point'||p.kind==='beam'),at:0}
    expect(conflict(ask(stem),partial)).toBeUndefined()
    expect(conflict(ask(stem),original)).toBeUndefined()
    expect(conflict(ask(stem),preview(original,{set:[{id:'F1',value:96}]}))).toBeTruthy()
    expect(conflict(ask('绕B点取矩',original),original)).toBeTruthy()
    for(const topic of ['扭矩电机的启动','市场供需平衡','统计学里的矩','注意力矩阵','重力加速度下的平抛运动','斜面滑动摩擦力'])
      expect(engine.score(ask(topic))).toBe(0)
    for(const incomplete of [
      '简支梁长2m，竖直向下荷载1kN，求支座反力','简支梁跨度5米，吊2kg求反力',
      '简支梁长2m，长度方向弯矩图怎么求','力矩，已知20N，求转动趋势','简支梁 12，载荷 18',
    ])expect(engine.plan(ask(incomplete))?.why,incomplete).toBeTruthy()
  })
  it('retains the original board for a prediction and exposes no result in the caption',()=>{
    const s=topic('先猜，'+stem)
    expect(s.guess).toBeTruthy()
    const x=engine.study(s,true)
    expect(x.prediction?.value).toBe(30)
    expect(x.caption).not.toContain('30')
    expect(x.facts.join('|')).not.toContain('30')
    expect(engine.study({...s,guess:undefined},true).facts.join('|')).toContain('30')
    const known=rig([point('Q',0),{id:'M',kind:'couple',at:'Q',value:23}])
    expect(engine.study(known,true).prediction).toBeUndefined()
    expect(engine.check({...known,guess:'猜力偶大小'})).not.toEqual([])
    expect(engine.check(rig(beam,{ask:'arm',target:'R'}))).not.toEqual([])
  })
})
