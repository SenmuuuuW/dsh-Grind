import { describe, expect, it } from 'vitest'
import { inspect, revise } from '../../src/model/lecture/chalk/state.js'
import type { Chalk,Part } from '../../src/model/lecture/chalk/types.js'
import { fieldK, mag, motionAt, probeAt, rad, trace } from '../../src/model/lecture/chalk/motion-calc.js'
import { planQuestion, whatIf } from '../../src/model/lecture/chalk/prepare.js'
import { engine } from '../../src/model/lecture/chalk/motion.js'

const scene=(...parts:Part[]):Chalk=>({type:'chalk',domain:'motion',id:'p',parts})
const clock={kind:'clock',id:'t',duration:5}
const block={kind:'body',id:'box',m:2}
const force={kind:'force',id:'Push',on:'box',fx:4,fy:0}
const request=(text:string)=>({text,id:'day',context:'',zh:true})
function built(text:string) {
  const plan=planQuestion(request(text))
  const first=plan.steps[0]?.do
  if(first?.type!=='chalk'||first.domain!=='motion')throw Error(plan.why??'No motion construction for '+text)
  return first
}

describe('同一张受力图推到指定时刻',()=>{
  it('力撤掉，速度连续，位移与分段积分一致，回放不积累误差',()=>{
    const input=scene(block,{...force,start:1,end:3},clock)
    const at=(t:number)=>motionAt(input,block,t)
    expect(inspect(input).ok).toBe(true)
    expect(at(1).net.x).toBe(4)
    expect(at(3).net.x).toBe(0)
    expect(at(3).velocity.x).toBe(4)
    const end=at(5)
    expect(end.position.x).toBe(12)
    expect(at(2).position.x).toBe(1)
    expect(at(5)).toEqual(end)
    const bad=revise(input,{drop:['box']})
    expect(bad.ok).toBe(false)
    expect(input.parts).toHaveLength(3)
  })
  it('滑停后会保持静止，过了最大静摩擦会反向，离面不按贴面算',()=>{
    const b={...block,slope:0,g:10,static:.3,mu:.2,speed:2}
    const resting=motionAt(scene(b,clock),b,4)
    expect(resting.position.x).toBeCloseTo(1)
    expect(resting.velocity.x).toBe(0)
    expect(resting.normal).toBe(20)
    const atLimit=motionAt(scene(b,{...force,fx:-6},clock),b,4)
    expect(atLimit.friction).toBe(6)
    expect(atLimit.hold).toBe(true)
    const reversing=motionAt(scene(b,{...force,fx:-8},clock),b,4)
    expect(reversing.velocity.x).toBeCloseTo(-11/3*2)
    expect(reversing.friction).toBe(4)
    expect(inspect(scene(b,{...force,fy:20.01})).ok).toBe(false)
  })
  it('夹角按全局坐标，有几个力就加几次，没有质量不编加速度',()=>{
    const q='物体受力，向东 4 N，向北 3 N，求合力。'
    const s=built(q)
    expect(s.example).toBe(false)
    const m=motionAt(s,s.parts[0]!,0)
    expect(m.net).toEqual({x:4,y:3})
    expect(mag(m.net)).toBe(5)
    expect(engine.study(s,true).facts.join('')).not.toContain('m/s²')
    const edit=whatIf(s,'向北的力改为 6 N',true)
    if(!edit.ok)throw Error(edit.why)
    expect(edit.state.study.prediction?.value).toBeCloseTo(Math.hypot(4,6))
    expect(s.parts[2]?.value).toBe(3)
    expect(engine.conflict!(request(q),edit.state.resolved)).toBeTruthy()
    expect(engine.plan(request('已知合力，受 3 N 和 4 N 两个力。'))?.steps).toHaveLength(0)
  })
  it('初速度、动摩擦和坡度本身不属于外力方向，力必须沿题设',()=>{
    const s=built('斜面倾角 30°，质量 2 kg 的物块在光滑斜面上，g=10 m/s²，向右拉力 6 N。')
    expect(s.parts.find(x=>x.kind==='force')).toMatchObject({angle:0,value:6})
    expect(motionAt(s,s.parts[0]!,0).normal).toBeCloseTo(20*Math.cos(Math.PI/6)+3)
    const time=built('质量 500 g 的小球从静止开始受到向右 2 N 的推力，2 秒后速度多大？')
    expect(time.parts[0]?.m).toBe(.5)
    expect(engine.study(time,true).prediction?.value).toBe(0)
    const end=revise(time,{at:120})
    if(!end.ok)throw Error(end.issues.join())
    expect(end.study.prediction?.value).toBeCloseTo(8)
  })
})

describe('场叠加、分层介质和角度',()=>{
  it('交换同号电荷后中点电场不变，换电荷符号全场反向，速度平面内的磁力不做功',()=>{
    const q={kind:'charge',id:'L',x:-1,y:0,q:1}
    const r={...q,id:'R',x:1}
    const p={kind:'probe',id:'P',x:0,y:0,q:-5,vx:3,vy:4}
    const uniform={kind:'uniform',id:'B',bz:.5}
    expect(probeAt(scene(q,r,p),p).E.x).toBe(0)
    const f=probeAt(scene(q,{...r,q:-1},p,uniform),p)
    expect(f.E.x).toBeCloseTo(2*fieldK)
    expect(f.electric.x).toBeCloseTo(-10*fieldK)
    expect(f.magnetic.x*3+f.magnetic.y*4).toBeCloseTo(0)
    expect(inspect(scene(q,{...p,x:-1})).ok).toBe(false)
    const problem=built('两点电荷 +2 nC 在 (-20,0) cm，-2 nC 在 (20,0) cm，求原点电场强度。')
    expect(problem.parts[0]?.x).toBe(-.2)
    expect(engine.study(problem,true).prediction?.value).toBeCloseTo(100*fieldK)
  })
  it('Snell 不变量、临界角和多层内反射的回程',()=>{
    const L={id:'i',kind:'ray',angle:30,n:1.5}
    const layer={id:'g',kind:'layer',n:1.8,depth:2}
    const air={id:'a',kind:'layer',n:1}
    const legs=trace(scene(L,layer,air))
    expect(legs).toHaveLength(3)
    for(const b of legs)expect(b.n2*Math.sin(b.angle*rad)).toBeCloseTo(.75)
    const critical=trace(scene({...L,angle:Math.asin(1/1.5)/rad},air)).at(-1)!
    expect(critical.mode).toBe('critical')
    expect(critical.stop.y).toBe(0)
    const back=trace(scene({...L,angle:-55},layer,air))
    expect(back.map(b=>b.mode)).toEqual(['incoming','transmit','reflect','transmit'])
    expect(back.at(-1)!.angle).toBeCloseTo(-55)
    expect(back.at(-1)!.stop.y).toBeCloseTo(1)
    expect(back.every(b=>b.stop.x<b.start.x)).toBe(true)
  })
  it('层顺序来自题目，少一个折射率不改用课本默认值',()=>{
    const given=built('光的折射，入射角 37°，三层介质折射率分别为 1.2、1.45、1.1。')
    expect(given.parts.map(x=>x.n)).toEqual([1.2,1.45,1.1])
    expect(planQuestion(request('入射角 27°，折射率为 1.6，求折射角。')).steps).toHaveLength(0)
    expect(planQuestion(request('工作压力会不会影响判断')).steps).toHaveLength(0)
  })
})

it('光滑面只算水平运动时不必编 g。没有角度的斜拉、粗糙面不能照套',()=>{
  const s=built('4 kg 的木块从静止开始，在光滑水平面上用 12 N 的力推了 3 秒，接着撤掉。第 7 秒末跑了多远？')
  const b=s.parts.find(p=>p.kind==='body')!
  expect(b.g).toBeUndefined()
  expect(motionAt(s,b,3).velocity.x).toBeCloseTo(9)
  expect(motionAt(s,b,7).position.x).toBeCloseTo(49.5)
  for(const v of ['在光滑水平面上斜拉','在粗糙水平面上推']){
    expect(planQuestion(request('4 kg 的木块从静止开始'+v+'，力为 12 N，经过 3 秒。')).steps).toEqual([])
  }
  const glass=built('平行玻璃砖里的光线为什么会偏移？')
  expect(glass.example).toBe(true)
  expect(glass.parts.map(p=>p.n)).toEqual([1,1.5,1])
})
