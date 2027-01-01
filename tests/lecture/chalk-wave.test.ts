import { describe, expect, it } from 'vitest'
import type { Chalk, Inquiry, Part } from '../../src/model/lecture/chalk/types.js'
import { engine, conflict } from '../../src/model/lecture/chalk/wave.js'
import { timeAt } from '../../src/model/lecture/chalk/wave-field.js'
import { beatNear, envelopeAt, extrema, peaks, sample, solve } from '../../src/model/lecture/chalk/wave-solve.js'
import { preview, resolved, snapshotWindow } from '../../src/model/lecture/chalk/wave-edits.js'

const tau=2*Math.PI
function wave(id:string,direction='right',phase=0,amplitude=.02,hz=1):Part{
  return {id,kind:'wave',direction,phase,amplitude,hz}
}
const medium:Part={id:'clock',kind:'medium',speed:4,unit:'cm'}
const probe=(x:number):Part=>({id:'P',kind:'probe',x})
const q=(text:string,previous?:Chalk,context=''):Inquiry=>({text,previous,context,id:'waves',zh:true})
const scene=(...parts:Part[]):Chalk=>({id:'s',domain:'wave',type:'chalk',parts})
const right=wave('A'),left=wave('B','left')
function steps(text:string,previous?:Chalk,context=''){
  const item=engine.plan(q(text,previous,context))
  if(!item?.steps.length)throw Error(item?.why??text)
  let s=previous!
  const all:Chalk[]=[]
  for(const {do:c} of item.steps){
    s=c.type==='chalk'?c:preview(s,c)
    expect(engine.check(resolved(s))).toEqual([])
    all.push(s)
  }
  return all
}
function plan(text:string,previous?:Chalk,context=''){
  return steps(text,previous,context).at(-1)!
}

describe('one time, one position, one displacement',()=>{
  it('moves crests at the signed phase speed while the marked point keeps its x',()=>{
    for(const w of [right,left]){
      const f=solve(scene(medium,w,probe(.5))).field
      const s=f.selected,sign=w===right?1:-1
      const at0=sample(f,.5,0),later=sample(f,.5,.125)
      expect(later.x).toBe(at0.x)
      expect(at0.y).toBeCloseTo(-sign*Math.SQRT1_2*.02,13)
      expect(at0.rate).toBeCloseTo(tau*.02*Math.SQRT1_2,13)
      const x=peaks(f,s,0)[0]!
      expect(sample(f,x+sign*.5,.125).y).toBeCloseTo(.02,13)
      expect(sample(f,x+sign*.5,.125).rate).toBeCloseTo(0,13)
    }
  })
  it('accepts 2 independent dispersion quantities, converts angular units and respects origin and cosine',()=>{
    const a=scene({id:'E',kind:'wave',direction:'right',amplitude:.125,k:Math.PI,omega:tau,origin:.25,form:'cos'})
    const b=scene({id:'Y',kind:'wave',direction:'right',amplitude:.125,speed:2,wavelength:2,origin:.25,phase:90})
    for(const s of [a,b]){
      const n=solve(s).field
      expect(n.selected.hz).toBe(1)
      expect(n.selected.speed).toBe(2)
      expect(sample(n,.25,0).y).toBe(.125)
      expect(sample(n,.75,0).y).toBe(0)
    }
  })
  it('keeps the coordinate stable over a continuous drag at a distant probe',()=>{
    const s=scene(medium,right,probe(40)),n=solve(s).field
    const v=preview(s,snapshotWindow(n,43.4)),u=solve(v).field
    expect(u.from).toBe(n.from)
    expect(u.to).toBe(n.to)
    expect(u.point.x).toBe(43.4)
  })
  it('replays a serialized diagram and permits independent named probes',()=>{
    const s=scene(medium,probe(.5),{id:'Q',kind:'probe',x:-1},right,wave('Z','right',37,.05,2))
    const a=preview(s,{at:33,focus:['Q','Z']})
    const frame=solve(a)
    expect(frame.field.selected.id).toBe('Z')
    expect(frame.reading.x).toBe(-1)
    expect(frame.reading.t).toBe(timeAt(frame.field))
    const b=preview(preview(a,{at:180}),{at:33})
    expect(solve(JSON.parse(JSON.stringify(b)))).toEqual(frame)
    expect(engine.study(a,false).facts.some(f=>f.includes('P · x ='))).toBe(true)
  })
})
describe('nodes, destructive interference and beats',()=>{
  it('identifies true nodes even after changing the relative phase and swapping the wave order',()=>{
    const f=solve(scene(medium,wave('R','right',90),left,probe(1.5)))
    expect(f.pattern.kind).toBe('standing')
    expect(f.pattern.envelope).toMatchObject({node:1.5,peak:.5,spacing:2,high:.04,low:0})
    for(const x of extrema(-6,6,1.5,2)){
      for(const t of [0,.125,.392,.7,1.05]){
        const v=sample(f.field,x,t)
        expect(v.size).toBe(0)
        expect(v.rate).toBe(0)
      }
    }
    expect(solve(scene(medium,left,wave('R','right',90))).pattern).toEqual(f.pattern)
    const simple=solve(scene(medium,right,left)).field
    expect(sample(simple,0,0).y).toBe(0)
    expect(sample(simple,0,0).size).toBe(.04)
  })
  it('distinguishes weaker minima from zero, and cancellation everywhere from nodes',()=>{
    const a=solve(scene(medium,right,wave('L','left',0,.019)))
    expect(a.pattern.kind).toBe('partial')
    expect(a.pattern.envelope!.low).toBeCloseTo(.001,13)
    expect(sample(a.field,1,.31).size).toBeCloseTo(.001,13)
    const b=solve(scene(medium,right,wave('T','right',180)))
    expect(b.pattern.kind).toBe('cancelled')
    for(const x of [-3,.1,.17,1,2.2])expect(sample(b.field,x,.47).y).toBe(0)
    const almost=solve(scene(medium,right,wave('T','right',180,.0200000001)))
    expect(almost.pattern.kind).toBe('travel')
    expect(almost.reading.size).toBeCloseTo(1e-10,14)
  })
  it('adds arbitrary directional groups using their actual phases',()=>{
    const a=solve(scene(medium,right,wave('R2','right',90),wave('L','left',45,Math.SQRT2*.02)))
    expect(a.pattern.kind).toBe('standing')
    expect(a.pattern.envelope!.high).toBeCloseTo(.04*Math.SQRT2)
    expect(sample(a.field,1,.317).size).toBe(0)
    const b=solve(scene(medium,right,wave('B','right',0,.03,1.02),wave('C','right',20,.02,2)))
    expect(b.pattern.kind).toBe('sum')
    expect(b.pattern.beats).toBeUndefined()
  })
  it('uses the frequency difference, never half the difference or the sum',()=>{
    const a=solve(plan('两支音叉一个是440Hz，另一个是442Hz，为什么出现拍频？'))
    expect(a.field.local).toBe(true)
    expect(a.field.unit).toBe('relative')
    expect(a.pattern.beats).toMatchObject({hz:2,period:.5,low:0,high:2})
    for(const t of [0,.125,.25,.5,3.125]){
      expect(sample(a.field,0,t).size).toBeCloseTo(2*Math.abs(Math.cos(2*Math.PI*t)),10)
    }
    const noBeat=solve(plan('同频 440Hz 的两列信号叠加，拍频是多少？'))
    expect(noBeat.pattern.beats).toBeUndefined()
  })
  it('accounts for unequal amplitudes, opposite propagation and an arbitrary probe in the envelope',()=>{
    const b=solve(scene(medium,wave('U','left',18,.03,11),wave('V','right',-73,.011,10.5),probe(.725)))
    expect(b.pattern.beats?.hz).toBeCloseTo(.5)
    for(const t of [-1,.033,.47,1.12,2.38]){
      expect(envelopeAt(b.pattern,t)).toBeCloseTo(sample(b.field,b.reading.x,t).size,11)
      expect(sample(b.field,b.reading.x,beatNear(b.pattern,t,true)).size).toBeCloseTo(.041,12)
      expect(sample(b.field,b.reading.x,beatNear(b.pattern,t,false)).size).toBeCloseTo(.019,12)
    }
  })
})
describe('in-class text, incremental changes and bounds',()=>{
  it('preserves equations in either sign convention and the original measurement units',()=>{
    const a=solve(plan('横波 y(x,t) = 3cm sin(2πx−4πt)，求 x=0m、t=0s 时质点速度'))
    expect(a.field.unit).toBe('cm')
    expect(a.field.selected.sign).toBe(1)
    expect(a.reading.rate).toBeCloseTo(-.12*Math.PI,12)
    const b=solve(plan('y1=2sin(6πt−πx)，y2=2sin(6πt+πx)，横波，x以m计，y以cm计，t以s计。x=0.5m处会动吗？'))
    expect(b.field.unit).toBe('cm')
    expect(b.pattern.kind).toBe('standing')
    expect(b.reading.size).toBe(0)
    const c=solve(plan('y=5sin[2π(t/0.4-x/2)]cm，x=0.5m，t=0.2s'))
    expect(c.reading.t).toBe(.2)
    expect(c.reading.y).toBeCloseTo(.05,12)
  })
  it('applies the origin trace, names, units and initial motion without guessing contradictory data',()=>{
    const a=plan('一列波的振动方程是 y=5sin(4πt) cm，传播速度为 8m/s 沿 +x 方向，求传播方程。')
    expect(solve(a).field.selected).toMatchObject({amplitude:.05,hz:2,speed:8,wavelength:4,sign:1})
    const formula=engine.study(a,true).facts.find(s=>s.includes('$y='))
    expect(formula).toContain('2t-\\frac{x}{4}')
    const b=plan('横波 t=0时x=0处位移为0且速度向上，振幅3cm，f=4Hz，v=8m/s，沿+x方向传播，在t=0.25s，x=0.5m的位移？')
    expect(solve(b).reading.y).toBeCloseTo(-.03)
    const c=plan('甲乙两列同频波叠加，波速4米/秒，振幅1厘米和2厘米，方向相反，频率2Hz')
    expect(solve(c).field.sources.map(e=>e.id)).toEqual(['甲','乙'])
    expect(engine.plan(q('两列波叠加，同相，相位差90°，波长2m，频率5Hz'))?.why).toContain('相位差')
    expect(engine.plan(q('右行波，频率为3Hz，y=0.02sin(8πt−5πx)m'))?.why).toContain('频率')
    expect(engine.plan(q('横波，频率3Hz，波速6m/s，t=0时x=0处位移为0，求1m处的速度。'))?.why).toContain('初相')
  })
  it('shows extrema at the actual crossing and turning point but keeps a supplied observation time',()=>{
    const text='一列行波 y = 0.03 sin(2π(4t - x/2) + π/3) m，'
    const s=solve(plan(text+'质点的最大速度是多少？'))
    expect(s.reading.y).toBeCloseTo(0,13)
    expect(Math.abs(s.reading.rate)).toBeCloseTo(.03*4*tau,13)
    const a=solve(plan(text+'质点最大加速度？'))
    expect(a.reading.rate).toBeCloseTo(0,13)
    expect(Math.abs(a.reading.y)).toBeCloseTo(.03,13)
    const timed=solve(plan(text+'观察 t=0.125s。最大速度是多少？'))
    expect(timed.reading.t).toBe(.125)
  })
  it('creates labelled examples only for concepts and introduces a new source through revise',()=>{
    const a=steps('驻波')
    expect(a[0]!.example).toBe(true)
    expect(a[0]!.guess).toBeTruthy()
    expect(engine.study(a[0]!,true).prediction?.value).toBeCloseTo(solve(a[0]!).reading.y*100)
    const b=steps('拍频')
    expect(solve(b[0]!).field.sources.length).toBe(1)
    expect(solve(b.at(-1)!).field.sources.length).toBe(2)
    const given='A wave has frequency 4 Hz, amplitude 2 cm, wavelength 3 m, and travels right.'
    expect(plan(given).example).toBeUndefined()
    expect(solve(plan('波峰怎么走？',undefined,given)).field.selected.speed).toBe(12)
  })
  it('preserves all other sources when revising a labelled part, including shared variables',()=>{
    const s=plan('波源 A 向右，振幅1cm，频率2Hz，初相0。波源 B 向左，振幅1cm，频率2Hz，初相0。波速4m/s。')
    s.parts.find(p=>p.id==='B')!.amplitude='$a'
    s.vars=[{name:'a',min:.001,max:.04,step:.001,value:.01}]
    const v=plan('将第二列的振幅改为 1.25cm',s)
    expect(v.parts.find(p=>p.id==='B')!.amplitude).toBe('$a')
    expect(v.vars![0]!.value).toBe(.0125)
    expect(s.vars![0]!.value).toBe(.01)
    const f=plan('把第一列的频率翻倍',v)
    const a=solve(resolved(v)),b=solve(resolved(f))
    expect(b.field.sources[0]!.hz).toBe(4)
    expect(b.field.sources[1]!.hz).toBe(2)
    expect(a.reading.t).toBeCloseTo(b.reading.t,12)
    expect(b.field.sources[0]!.wavelength).toBe(1)
    expect(engine.plan(q('把 B 振幅改成 1m',s))?.why).toBeTruthy()
  })
  it('moves the probe, reverses waves and adds and removes a source without replacing the drawing',()=>{
    const a=plan('横波'),b=plan('再加一列完全相同的反向波',a)
    expect(solve(b).pattern.kind).toBe('standing')
    const c=plan('把测点移到波节',b)
    expect(solve(c).reading.size).toBe(0)
    expect(solve(plan('移到最近的波腹',c)).reading.size).toBeCloseTo(.04)
    expect(solve(plan('Reverse the second wave',c)).pattern.kind).toBe('travel')
    expect(solve(plan('Move the probe to x = 0.65 m',c)).reading.x).toBe(.65)
    expect(solve(plan('去掉第2列',c)).field.sources.length).toBe(1)
    expect(engine.plan(q('把频率翻倍',c))?.why).toBeTruthy()
  })
  it('adds a named source at the requested time and keeps the first wave when editing a probe',()=>{
    const first=plan('横波')
    const second=plan('再加一列波 B，振幅2cm，频率3Hz，向左，在 t=0.25s 看叠加',first)
    expect(solve(second).field.sources[1]).toMatchObject({id:'B',hz:3,amplitude:.02,sign:-1})
    expect(solve(second).reading.t).toBe(.25)
    const point=plan('再添一个测点 Q 放在x=0.75m',second)
    expect(solve(point).field.point).toEqual({id:'Q',x:.75})
    expect(solve(point).field.sources[0]).toEqual(solve(first).field.sources[0])
    expect(engine.plan(q('再添一个测点 Q 放在x=1.25m',point))?.why).toContain('名字')
  })
  it('rejects impossible, incomplete and undersampled specifications without silent clipping',()=>{
    for(const s of [scene(medium),scene(medium,{...right,phase:NaN}),scene(medium,{...right,hz:0}),
      scene(medium,{...right,direction:'side'}),scene(medium,{...right,wavelength:3}),scene(medium,{...right,amplitude:-1}),
      scene({...medium,steps:8},right),scene({...medium,duration:20},right),scene({...medium,local:true},right),
      scene(medium,right,probe(1e15)),scene(medium,{...right,formula:'not code'}),scene(medium,right,right)])
      expect(engine.check(s)).not.toEqual([])
    for(const text of ['横波频率为2Hz，向右运动','简谐波波速为 3m/s，波长2m，频率4Hz',
      '波源频率5Hz，振幅1cm，波速10m/s，求 t=0.4s 的位移','两列波频率分别4Hz和5Hz，求驻波波节',
      '横波 y=sin(t*x) m','波 y=cos(3t-πx)sin(4t) cm','拍频为 3Hz，求两个频率'])
      expect(engine.plan(q(text))?.why,text).toBeTruthy()
    for(const text of ['不要画图，讲驻波','半波整流电路','量子波函数','双缝干涉条纹','驻波比',
      '固定弦的驻波','拍照构图','交流电压的相位差','正弦波数字信号采样','拍号与节拍'])
      expect(engine.score(q(text)),text).toBe(0)
  })
  it('does not reject a correct partial diagram or equivalent sine reference',()=>{
    const text='y1=2sin(2πt-πx)cm，y2=2sin(2πt+πx)cm，测点 x=0.5 m'
    const a=plan(text),first=preview(a,{drop:['y2']})
    expect(conflict(q(text),first)).toBeUndefined()
    expect(conflict(q(text),preview(a,{set:[{id:'y1',form:'cos',phase:-90}]}))).toBeUndefined()
    for(const shift of [{id:'y1',hz:3},{id:'y1',amplitude:.03},{id:'y1',direction:'left'},{id:'P',x:.6}]){
      expect(conflict(q(text),preview(a,{set:[shift]}))).toBeTruthy()
    }
    expect(conflict(q('第二列振幅减半',a),a)).toBeTruthy()
  })
})
