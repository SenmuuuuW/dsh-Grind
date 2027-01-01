import { describe, expect, it } from 'vitest'
import type { Chalk, Inquiry, Part } from '../../src/model/lecture/chalk/types.js'
import { conflict, engine } from '../../src/model/lecture/chalk/incline.js'
import { end, read, solve } from '../../src/model/lecture/chalk/incline-model.js'
import { preview, resolve } from '../../src/model/lecture/chalk/incline-revise.js'

const plane:Part={id:'s',kind:'plane',sin:.6,cos:.8,g:10,mu:.25,static:.5}
const block:Part={id:'p',kind:'block',on:'s',m:2,speed:8}
const pair=(p=plane,b=block,at=end):Chalk=>({id:'ex',type:'chalk',domain:engine.domain,parts:[p,b],at})
const ask=(text:string,previous?:Chalk,context='',zh=true):Inquiry=>({text,previous,context,zh,id:'lesson'})
function draft(text:string,previous?:Chalk,context='',zh=true){
  const q=ask(text,previous,context,zh)
  const p=engine.plan(q)
  expect(engine.score(q),text).toBeGreaterThanOrEqual(2)
  if(!p?.steps.length)throw Error(p?.why??text)
  let scene=previous!
  const scenes:Chalk[]=[]
  for(const step of p.steps){
    expect(step.say.length).toBeLessThanOrEqual(400)
    if(previous)expect(step.do.type).toBe('revise')
    scene=step.do.type==='chalk'?step.do:preview(scene,step.do)
    expect(engine.check(resolve(scene))).toEqual([])
    scenes.push(scene)
  }
  return {scenes,scene,frame:solve(resolve(scene)),say:p.steps.map(s=>s.say).join(' ')}
}
describe('motion on a fixed plane',()=>{
  it('stops exactly and reverses friction only when it starts to slide back',()=>{
    const start=solve(pair(plane,block,0))
    expect(start.velocity).toBe(8)
    expect(start.friction).toBeCloseTo(-.2)
    expect(start.acceleration).toBeCloseTo(-.8)
    const top=solve(pair(plane,block,120))
    expect(top).toMatchObject({stage:'turn',t:1,x:4,velocity:0})
    expect(top.acceleration).toBeUndefined()
    expect(top.friction).toBeUndefined()
    expect(top.ramp.decision).toBe('slide')
    const endFrame=solve(pair())
    expect(endFrame.friction).toBeCloseTo(.2)
    expect(endFrame.acceleration).toBeCloseTo(-.4)
    expect(endFrame.t).toBeCloseTo(1+Math.SQRT2)
    expect(endFrame.velocity).toBeCloseTo(-4*Math.SQRT2)
    expect(endFrame.x).toBe(0)
  })
  it('uses only the static force needed, including a perfectly balanced threshold',()=>{
    for(const limit of [.75,.9,8]){
      const f=solve(pair({...plane,static:limit}))
      expect(f.stage).toBe('rest')
      expect(f.friction).toBeCloseTo(.6)
      expect(f.acceleration).toBe(0)
      expect(f.x).toBe(4)
      expect(f.velocity).toBe(0)
      expect(f.ramp.cap).toBeCloseTo(.8*limit)
    }
    expect(solve(pair({...plane,static:.75-1e-9})).stage).toBe('down')
    expect(solve(pair({...plane,static:.75+1e-9})).stage).toBe('rest')
  })
  it('does not turn a missing static coefficient into a made-up return',()=>{
    const absent={id:'s',kind:'plane',tan:.75,mu:.25}
    const unknown=solve(pair(absent))
    expect(unknown.ramp.decision).toBe('open')
    expect(unknown.stage).toBe('unknown')
    expect(unknown.x).toBeUndefined()
    expect(unknown.velocity).toBeUndefined()
    expect(solve(pair({...absent,mu:.75})).ramp.decision).toBe('stay')
    const observed=solve(pair(absent,{...block,returns:true}))
    expect(observed.backSpeed).toBeCloseTo(Math.sqrt(32))
    expect(observed.ramp.limit).toBeUndefined()
  })
  it('supports a real observation before, at, and after the apex, even below the starting point',()=>{
    for(const time of [0,.25,1,1.1,2,5]){
      const f=solve(pair(plane,{...block,time}))
      expect(f.t).toBe(time)
      expect(f.velocity).toBeCloseTo(time<1?8-8*time:-4*(time-1))
      expect(f.x).toBeCloseTo(time<1?8*time-4*time*time:4-2*(time-1)**2)
      if(time===1)expect(f.stage).toBe('turn')
    }
    const rest=solve(pair({...plane,static:.9},{...block,time:2.5}))
    expect(rest).toMatchObject({t:2.5,stage:'rest',x:4,velocity:0})
  })
  it('distinguishes a release from a launch, uniform descent and downhill braking',()=>{
    const released=solve(pair(plane,{...block,speed:0,time:1}))
    expect(released.stage).toBe('down')
    expect(released.velocity).toBeCloseTo(-4)
    expect(released.x).toBeCloseTo(-2)
    const sliding={...block,state:'down',speed:2,time:2}
    const even=solve(pair({...plane,mu:.75,static:.85},sliding))
    expect(even).toMatchObject({stage:'down',acceleration:0,velocity:-2,x:-4})
    const stopped=solve(pair({...plane,mu:1,static:1.1},sliding))
    expect(stopped.stage).toBe('rest')
    expect(stopped.x).toBeCloseTo(-1)
    const flat=solve(pair({id:'s',kind:'plane',angle:0,mu:0,g:10},{...block,time:3}))
    expect(flat).toMatchObject({x:24,velocity:8,acceleration:0,stage:'up'})
    expect(flat.turn).toBeUndefined()
  })
  it('conserves mechanical energy on a smooth plane and accounts for sliding losses on each leg',()=>{
    for(const mu of [0,.03,.2,.4]){
      const p={...plane,mu}
      for(const at of [0,15,60,120,178,214,240]){
        const f=solve(pair(p,block,at))
        const path=at<=120?f.x!:2*f.stopDistance!-f.x!
        expect(f.velocity!**2/2+10*.6*f.x!+mu*10*.8*path).toBeCloseTo(32,10)
        const again=solve(JSON.parse(JSON.stringify(pair(p,block,at))) as Chalk)
        expect(again).toEqual(f)
      }
    }
  })
  it('rejects inconsistent ratios, non-sliding laws, unsupported time, and unsupported connections',()=>{
    for(const p of [{...plane,mu:-.1},{...plane,static:.1},{...plane,g:0},{...plane,angle:34},
      {...plane,sin:1},{...plane,tan:3},{...plane,foo:1},{...plane,cos:.9},{...plane,mu:Infinity}])
      expect(engine.check(pair(p)).length).toBeGreaterThan(0)
    for(const b of [{...block,m:0},{...block,returns:false},{...block,state:'rest'},{...block,on:'no'},
      {...block,time:-1},{id:'p',kind:'block',time:2}])expect(engine.check(pair(plane,b)).length).toBeGreaterThan(0)
    expect(engine.check(pair(plane,block,241)).length).toBeGreaterThan(0)
  })
})
describe('natural classroom inputs',()=>{
  it('keeps the stated school approximations and Chinese units',()=>{
    const d=draft('质量200克的滑块以8m/s沿倾角37°的斜面向上滑，sin37°=3/5，cos37°=4/5，静、动摩擦因数分别为0.5和0.25，g取10N/kg。')
    expect(d.frame.stopTime).toBe(1)
    expect(d.frame.ramp).toMatchObject({m:.2,angle:37,sin:.6,cos:.8,g:10,limit:.5,mu:.25,approximate:true})
    expect(d.scene.example).toBeUndefined()
    expect(d.frame.velocity).toBeCloseTo(-Math.sqrt(32))
  })
  it('solves in g and per kilogram without assigning a clock, mass or initial speed',()=>{
    const t='物体沿斜面上滑，tan θ=3/4，μs=0.5，μk=1/4，上滑、下滑的加速度是什么？'
    const a=draft(t)
    expect(a.frame.ramp.m).toBeUndefined()
    expect(a.frame.ramp.speed).toBeUndefined()
    expect(a.frame.ramp.g).toBeUndefined()
    expect(a.frame.t).toBeUndefined()
    expect(a.say).not.toContain(' s')
    expect(a.say).toContain('−0.8g')
    expect(a.say).toContain('−0.4g')
    const b=draft(t+'取g=10m/s²')
    expect(b.say).toContain('6 N/kg')
    expect(b.say).toContain('−8 m/s²')
    expect(b.frame.stopDistance).toBeUndefined()
  })
  it('keeps coefficient pairs distinct, and does not turn acceleration into gravity',()=>{
    const a=draft('沿斜面上滑，μs 与 μk 分别为 .6、.3，tan θ=.7')
    expect(a.frame.ramp).toMatchObject({mu:.3,limit:.6,decision:'slide'})
    const b=draft('沿斜面上滑，tanθ=3/4，μk=.25，g=10，v0=8m/s，t=1.5s时在哪')
    expect(b.frame.stage).toBe('unknown')
    expect(b.say).toContain('不能确定 t = 1.5 s')
    expect(engine.plan(ask('沿斜面上滑，μs=.6、μk=.3，tan θ=.7，a=8m/s²'))?.why).toBeTruthy()
  })
  it('takes an angle alone, a radical, or an English problem as supplied',()=>{
    const rest=draft('倾角为30度的粗糙斜面，μs=√3/3，μk=0.3，从静止释放，会下滑吗？')
    expect(rest.frame.ramp.decision).toBe('stay')
    const en=draft('A 2 kg block slides up a 30° incline at 5 m/s. μs = 0.55, μk = 0.2, g=9.8 m/s². Does it slide back?',undefined,'',false)
    expect(en.frame.ramp).toMatchObject({g:9.8,m:2,speed:5,mu:.2,limit:.55})
    expect(en.frame.ramp.decision).toBe('slide')
    expect(en.say).not.toMatch(/[\u4e00-\u9fff]/)
    const ctx=draft('最高点会停住吗？',undefined,'静摩擦系数0.68，动摩擦系数0.4，物体沿倾角30°的斜面向上滑。')
    expect(ctx.frame.ramp.decision).toBe('stay')
  })
  it('marks invented examples, leaves unrelated statics and external pulls to their own engines',()=>{
    expect(draft('斜面上滑的全过程').scene.example).toBe(true)
    for(const text of ['斜面受力图','斜面上滑块质量2kg，画受力图','斜面上的物体静止，摩擦力沿斜面向上。画受力图。','物块放在30°的斜面上，求支持力','滑轮拉着木块沿斜面上滑',
      '沿斜面上滑时还有10 N拉力','光滑斜面上的小球滚动','不用画图，解释斜面上滑','上滑时的负载','直线的斜率'])
      expect(engine.score(ask(text)),text).toBe(0)
    for(const text of ['沿斜面向上滑，μk=.2，v₀=10m/s','沿斜面上滑速度5m/s，角度60°，g=10，斜面长2米，μk=.1',
      '物体沿斜面上滑，θ=20°，μk=.2，μs=.1'])expect(engine.plan(ask(text))?.why,text).toBeTruthy()
  })
  it('respects an explicitly observed slide back without making up a static coefficient',()=>{
    const a=draft('一物块沿粗糙斜面上滑后又下滑，tanθ=3/4，μk=.2。')
    expect(a.frame.stage).toBe('down')
    expect(a.frame.ramp.limit).toBeUndefined()
    const b=draft('物块沿斜面向上滑，θ=30°，动摩擦因数和静摩擦因数均为0.2，v₀=8 m/s')
    expect(b.frame.ramp).toMatchObject({mu:.2,limit:.2})
    expect(draft('斜面上滑块从高处开始下滑，μk=.2，θ=30°').frame.ramp.state).toBe('down')
  })
  it('keeps the same geometry and physical units when changing one condition or revisiting a moment',()=>{
    const start=draft('斜面上滑，tanθ=3/4，μk=.25，μs=.8，g=10，v0=8m/s。能否回滑？')
    const before=start.scene
    const descending=draft('把静摩擦因数改成0.5',before)
    expect(descending.frame.ramp.decision).toBe('slide')
    expect(read(before).limit).toBe(.8)
    expect(descending.frame.stopTime).toBe(1)
    expect(draft('那如果 t=1.5s 呢',descending.scene).frame.velocity).toBeCloseTo(-2)
    expect(draft('只看速度刚好变成0时',descending.scene).frame.stage).toBe('turn')
    expect(draft('如果 μs 恰好等于 μk 呢？',before).frame.ramp.limit).toBe(.25)
    expect(draft('只给动摩擦因数，能判断会不会下滑吗？',before).frame.ramp.decision).toBe('open')
    expect(draft('如果倾角换成30°呢？',before).frame.ramp.sin).toBeCloseTo(.5)
    expect(draft('把初速翻倍',before).frame.stopDistance).toBe(16)
    expect(draft('换成光滑斜面',before).frame.backSpeed).toBe(8)
  })
  it('keeps variable links and flags wrong values and unsupported claims',()=>{
    const start=pair({...plane,static:'$held'})
    start.vars=[{name:'held',min:.25,max:2,value:.5,step:.01}]
    const next=draft('将静摩擦系数改成0.85',start)
    expect(next.scene.parts[0]!.static).toBe('$held')
    expect(next.scene.vars![0]!.value).toBe(.85)
    expect(start.vars[0]!.value).toBe(.5)
    const text='斜面上滑，sinθ=.6，cosθ=.8，μk=.25，μs=.5，g=10，m=2kg，v0=8m/s'
    expect(conflict(ask(text),pair())).toBeUndefined()
    expect(conflict(ask(text),pair({...plane,static:.7}))).toBeTruthy()
    expect(conflict(ask(text),pair(plane,{...block,m:1}))).toBeTruthy()
    expect(conflict(ask('斜面上滑，sinθ=.6，μk=.25，g=10'),pair())).toBeTruthy()
  })
})
