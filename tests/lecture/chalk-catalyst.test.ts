import { describe, expect, it } from 'vitest'
import { engine, conflict } from '../../src/model/lecture/chalk/catalyst.js'
import { domain, frames, instant, solve, resolve } from '../../src/model/lecture/chalk/catalyst-state.js'
import type { Chalk, Inquiry, Part, Revise } from '../../src/model/lecture/chalk/types.js'

function inquiry(text:string,previous?:Chalk,context=''):Inquiry{
  return {text,previous,id:'journey',context,zh:!!text.match(/[\u3400-\u9fff]/)}
}
function first(text:string,context=''){
  const action=engine.plan(inquiry(text,undefined,context))?.steps[0]?.do
  if(action?.type!=='chalk')throw Error('No lesson for '+text)
  return action
}
function apply(scene:Chalk,patch:Revise):Chalk{
  expect(patch.target).toBe(scene.id)
  const parts=scene.parts.map(p=>({...p,...patch.set?.find(c=>c.id===p.id)}))
  return {...scene,parts:[...parts,...patch.add??[]],guess:undefined,at:patch.at??scene.at,focus:patch.focus??scene.focus,vars:patch.vars??scene.vars}
}
function changed(old:Chalk,text:string){
  const step=engine.plan(inquiry(text,old))?.steps[0]?.do
  if(step?.type!=='revise')throw Error('No continuation for '+text)
  return apply(old,step)
}
function recipe(r:Partial<Part>={},c:Partial<Part>={},m:Partial<Part>={}):Chalk{
  return {type:'chalk',id:'read',domain,focus:['mix'],parts:[
    {id:'reaction',kind:'reaction',from:'L',to:'R',kf:.3,kr:.7,unit:'s',...r},
    {id:'cat',kind:'catalyst',of:'reaction',factor:3,...c},
    {id:'mix',kind:'mixture',of:'reaction',initial:0,time:Math.log(2),...m}
  ]}
}
const question='同温下 M ⇌ N，kf=0.23 s⁻¹，kr=0.11 s⁻¹，初始 N 占 32%，催化剂把两个方向同时加快 5 倍。7 秒后 N 占多少？'
const levels='催化前后，反应物自由能为 3，产物自由能为 −9，未催化峰顶为 51，催化后峰顶为 28 kJ/mol。'

describe('A ⇌ B, same system at the same temperature',()=>{
  it('uses the exact reversible law at a hand-calculable half time and at zero',()=>{
    const s=solve(recipe())
    expect(s.end).toBe(frames)
    expect(s.eq).toBeCloseTo(.3,13)
    expect(s.now!.regular.b).toBeCloseTo(.15,13)
    expect(s.now!.faster!.b).toBeCloseTo(.3*7/8,13)
    expect(instant(s,0)!.faster!.b).toBe(0)
    expect(engine.study(recipe(),true).prediction!.value).toBeCloseTo(26.25)
    expect(engine.study({...recipe(),at:0},true).prediction!.value).toBeCloseTo(26.25)
  })
  it('conserves the whole and replays exactly at every frame including a reversed start',()=>{
    const q=recipe({kf:.32,kr:.71},{factor:6.75},{initial:.91,time:4})
    const s=solve(q)
    const copy=JSON.parse(JSON.stringify(q))
    for(let at=0;at<=frames;at++){
      const now=solve({...q,at}).now!
      expect(now).toEqual(solve({...copy,at}).now)
      expect(now.faster!.b).toBeLessThanOrEqual(now.regular.b+1e-14)
      expect(now.faster!.b).toBeGreaterThanOrEqual(s.eq!-1e-14)
      expect(now.faster!.b).toBeCloseTo(instant(s,now.time*s.factor!)!.regular.b,13)
      for(const a of [now.regular,now.faster!]){
        expect(a.a+a.b).toBeCloseTo(1,14)
        expect(Math.min(a.a,a.b)).toBeGreaterThanOrEqual(0)
      }
    }
    expect(engine.study(q,true).caption).toContain('更快减少')
  })
  it('keeps a dynamic equilibrium and equal opposing fluxes, including when m=1',()=>{
    const s=solve(recipe({},{factor:6},{initial:.3}))
    expect(s.now!.regular.b).toBe(.3)
    expect(s.now!.faster!.b).toBe(.3)
    expect(s.now!.faster!.forward).toBeCloseTo(1.26)
    expect(s.now!.faster!.reverse).toBeCloseTo(1.26)
    const same=solve(recipe({},{factor:1}))
    expect(same.now!.regular).toEqual(same.now!.faster)
    expect(same.profile.via).toBe(same.profile.peak)
  })
  it('handles widely separated scales without negative populations or NaN',()=>{
    for(const a of [0,.73,1]){
      const s=solve(recipe({kf:1e-5,kr:1e6,unit:'ms'},{factor:1e6},{time:1e8,unit:'h',initial:a}))
      expect(s.now!.faster!.b).toBeCloseTo(1e-5/(1e6+1e-5),18)
      expect(Number.isFinite(s.now!.faster!.reverse)).toBe(true)
    }
    expect(instant(solve(recipe()),1e-24)!.regular.b).toBeGreaterThan(0)
    expect(solve(recipe({},{},{time:0})).end).toBe(0)
  })
  it('rejects impossible values, dangling objects, and inconsistent levels or constants',()=>{
    const wrong=[recipe({K:2}),recipe({kf:0}),recipe({kr:-1}),recipe({kf:Infinity}),recipe({order:'down'}),
      recipe({},{factor:.9}),recipe({},{of:'absent'}),recipe({},{},{initial:1.3}),recipe({},{},{time:-1}),
      {...recipe(),at:121},recipe({bad:1}),recipe({from:'L',to:'L'}),recipe({from:'<b>L</b>'})]
    for(const q of wrong)expect(engine.check(q)).not.toEqual([])
  })
  it('uses four supplied energy levels and measures from the correct endpoint',()=>{
    const q=first(levels),s=solve(q)
    expect(s.end).toBe(0)
    expect(s.profile).toEqual({left:3,right:-9,peak:51,via:28,unit:'kJ/mol'})
    expect(engine.study({...q,focus:[s.energies!.id]},true).prediction?.value).toBe(25)
    const back=changed(q,'换到逆向看看')
    expect(engine.study({...back,focus:[s.energies!.id]},true).prediction?.value).toBe(37)
    expect(engine.study(q,true).facts.join(' ')).toContain('ΔG° = −12')
    for(const wrong of [{via:-3},{peak:10},{unit:'J'}]){
      expect(engine.check({...q,parts:q.parts.map(p=>p.kind==='profile'?{...p,...wrong}:p)})).not.toEqual([])
    }
  })
})

describe('classroom planning with actual quantities',()=>{
  it('teaches a concept without manufacturing a clock, energy scale or numerical rates',()=>{
    const q=first('酶为什么能加快反应却无法改变平衡？')
    expect(q.example).toBe(true)
    const s=solve(q)
    expect(s.profile.unit).toBeUndefined()
    expect(s.illustrated).toBe(true)
    expect(s.profile.peak).toBeGreaterThan(s.profile.via)
    expect(s.profile.via).toBeGreaterThan(Math.max(s.profile.left,s.profile.right))
    expect([s.kf,s.kr,s.eq,s.now,s.factor,s.duration,s.initial].every(x=>x===undefined)).toBe(true)
    expect(engine.study(q,true).prediction).toMatchObject({value:1,choices:['偏向 A','比例不变','偏向 B']})
    expect(engine.study(q,true).facts.join(' ')).not.toMatch(/kJ|秒|s⁻¹|[0-9]%/)
  })
  it('keeps classroom conditions over five or fewer steps and moves the shared clock once',()=>{
    const q=inquiry(question),plan=engine.plan(q)!
    expect(plan.steps.length).toBeGreaterThanOrEqual(3)
    expect(plan.steps.length).toBeLessThanOrEqual(5)
    let scene=first(question)
    expect(scene.at).toBe(0)
    expect(solve(scene)).toMatchObject({from:'M',to:'N',kf:.23,kr:.11,factor:5,duration:7,initial:.32})
    for(const step of plan.steps){
      if(step.do.type==='revise')scene=apply(scene,step.do)
      expect(engine.check(scene)).toEqual([])
      expect(conflict(q,scene)).toBeUndefined()
      expect(scene.example).toBeFalsy()
      expect(step.say).not.toMatch(/NaN|undefined/)
    }
    expect(solve(scene).now!.time).toBe(7)
    expect(solve(first('看两个方向的势垒',question))).toMatchObject({kf:.23,kr:.11,initial:.32})
  })
  it('reads different time units, paired rate syntax, custom labels and fractions',()=>{
    const a=solve(first('U ⇌ V. Forward and reverse rate constants are 0.5 and 0.7 min⁻¹. Initially 20% V. Catalyst doubles both rates. After 15 seconds?'))
    expect(a).toMatchObject({unit:'min',clock:'s',kf:.5,kr:.7,factor:2,initial:.2,duration:15})
    expect(a.final!.regular.b).toBeCloseTo(.5/1.2+(.2-.5/1.2)*Math.exp(-.3))
    const b=solve(first('可逆反应甲⇌乙，正逆速率常数是0.2、0.06每秒。同时变成8倍，开始时乙占10%，经过5秒呢？'))
    expect(b).toMatchObject({from:'甲',to:'乙',kf:.2,kr:.06,factor:8,initial:.1,unit:'s',duration:5})
    const c=solve(first('可逆催化反应 S ⇌ P，k₊=1.1，k₋=0.3，初始S:P=3:1，催化6倍，t=2.5'))
    expect(c).toMatchObject({from:'S',to:'P',initial:.25,factor:6,duration:2.5})
    expect(c.clock).toBeUndefined()
  })
  it('does not make an unspecified multiplier or a duration out of a rate',()=>{
    const s=solve(first('催化剂，Q ⇌ R，kf=0.3 s⁻¹，kr=0.1 s⁻¹，起初只有 Q'))
    expect(s.duration).toBeUndefined()
    expect(s.now).toBeUndefined()
    expect(s.eq).toBeCloseTo(.75)
    const u=solve(first('催化剂，Q ⇌ R，kf=0.3 s⁻¹，kr=0.1 s⁻¹，起初只有 Q，1秒后'))
    expect(u.now!.faster).toBeUndefined()
    expect(u.now!.regular.b).toBe(0)
    expect(u.final!.regular.b).toBeGreaterThan(0)
    expect(u.final!.faster).toBeUndefined()
  })
  it('adapts the prediction to the question',()=>{
    const t=first('先猜一下，'+question)
    expect(t.guess).toContain('7 s')
    expect(engine.study(t,true).prediction?.unit).toBe('%')
    const k=first('催化剂，K=4，预测平衡时产物的比例')
    expect(engine.study(k,true).prediction?.value).toBeCloseTo(80)
    const g=first(levels+'先猜逆向势垒')
    expect(g.guess).toContain('逆向')
    expect(engine.study(g,true).prediction?.value).toBe(37)
  })
  it('keeps the original when adding, editing or rebinding one parameter',()=>{
    const a=first('A ⇌ B 的催化反应，kf=0.26/s，kr=0.11/s，起初只有 A')
    const b=changed(changed(a,'改成 9 倍'),'过了 6 秒后呢？')
    expect(solve(b)).toMatchObject({duration:6,factor:9,at:120,initial:0,kf:.26,kr:.11})
    const c:Chalk={...b,parts:b.parts.map(p=>p.kind==='catalyst'?{...p,factor:'$m'}:p),vars:[{name:'m',value:9,min:1,max:10,step:1}]}
    const d=changed(c,'现在换成 12.43 倍')
    expect(d.parts[1]!.factor).toBe('$m')
    expect(solve(resolve(d)).factor).toBe(12.43)
    expect(solve(changed(b,'换到逆向看看')).side).toBe('reverse')
    expect(solve(changed(b,'把初始 B 占比改为 95%')).initial).toBeCloseTo(.95)
  })
  it('flags a changed quantity without treating an unfinished construction as wrong',()=>{
    const q=inquiry(question),scene=first(question)
    expect(conflict(q,{...scene,parts:scene.parts.slice(0,2)})).toBeUndefined()
    expect(conflict(q,first(question.replace('32%','30%')))).toContain('initial')
    expect(conflict(q,first(question.replace('0.23','0.25')))).toContain('kf')
    expect(conflict(q,first(question.replace('5 倍','7 倍')))).toContain('factor')
    expect(conflict(inquiry('为什么酶能加快反应？'),scene)).toBeTruthy()
  })
  it('distinguishes a ratio from two rates and preserves a physical unit conversion',()=>{
    const pair=first('酶对反应物 ⇌ 产物的影响，正逆速率常数为 7∶3')
    const s=solve(pair)
    expect(s.from).toBe('反应物')
    expect(s.eq).toBeCloseTo(.7)
    expect(s.kr).toBeUndefined()
    expect(s.now).toBeUndefined()
    expect(conflict(inquiry('催化反应，K=3'),first('催化剂，kf=3，kr=1'))).toContain('kf')
    const q=inquiry('催化反应，S ⇌ P，kf=0.5/s，kr=0.2/s，催化剂使两者是原来的 3 倍，初始只有 S，90 秒后呢')
    const inMin=first('催化反应，S ⇌ P，kf=30/min，kr=12/min，催化剂使两者是原来的 3 倍，初始只有 S，1.5 分钟后呢')
    expect(conflict(q,inMin)).toBeUndefined()
    const prev=first(question)
    const changedTooMuch=first(question.replace('0.11','0.12').replace('5 倍','2 倍'))
    expect(conflict(inquiry('只把共同倍数改为2倍',prev),changedTooMuch)).toContain('kr')
  })
  it('keeps the target distinct from the clock and understands spoken multipliers',()=>{
    const text='催化剂，Q ⇌ P，正反应速率常数和逆反应速率常数分别是0.3和0.5每秒，催化后为原来的两倍，初始P占比5%，观察了4秒。先猜平衡时的占比。'
    const scene=first(text)
    expect(solve(scene)).toMatchObject({kf:.3,kr:.5,factor:2,initial:.05,duration:4})
    expect(scene.focus).toEqual(['pair'])
    expect(engine.study(scene,true).prediction!.value).toBeCloseTo(37.5)
    expect(solve(changed(scene,'把共同倍数换成五倍')).factor).toBe(5)
    expect(engine.study(recipe({},{factor:1}),true).caption).toContain('没有加速')
  })
  it('does not commandeer other topics or unsupported chemistry',()=>{
    for(const x of ['经济增长的催化剂','竞争性抑制剂','酶促反应的米氏方程','酶催化，不要画图','催化剂市场'])
      expect(engine.score(inquiry(x))).toBe(0)
    for(const x of ['酶为什么会让反应更快？','How can an enzyme speed up the reverse reaction?','生物催化与平衡'])
      expect(engine.score(inquiry(x))).toBeGreaterThanOrEqual(3)
    for(const x of ['催化剂，A+B⇌C','催化剂只加快正反应 4 倍','催化剂让正向变成 6 倍，逆向 2 倍',
      '催化剂，初始 A 占 40%，B 占 75%','催化剂，A → B','催化剂，升温后速率如何？','催化剂，活化能 40 kJ/mol']){
      const p=engine.plan(inquiry(x))
      expect(p?.steps,x).toEqual([])
      expect(p?.why).toBeTruthy()
    }
  })
})
