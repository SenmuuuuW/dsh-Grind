import { describe, expect, it } from 'vitest'
import type { Chalk, Inquiry, Part } from '../../src/model/lecture/chalk/types.js'
import { engine, conflict } from '../../src/model/lecture/chalk/phasor.js'
import { instantaneous, mag, minus, plus, polar, tau, zero, type C } from '../../src/model/lecture/chalk/phasor-complex.js'
import { inputRatio, response, solve } from '../../src/model/lecture/chalk/phasor-solve.js'
import { balance, sweep } from '../../src/model/lecture/chalk/phasor-trace.js'
import { preview, resolved } from '../../src/model/lecture/chalk/phasor-revise.js'

function e(id:string,kind:string,value:number,a='A',b='0'):Part{return {id,kind,value,a,b}}
const V=e('V','source',100),I=e('I','current',2,'0','A')
const R=e('R','resistor',30),L=e('L','inductor',.4),C0=e('C','capacitor',250e-6)
const port:Part={id:'Z',kind:'port',a:'A',b:'0'}
const parallel=[L,C0]
const series=[{...L,b:'B'},{...C0,a:'B'}]
const scene=(parts:Part[],omega=100):Chalk=>({type:'chalk',domain:'phasor',id:'s',parts:[{id:'f',kind:'frequency',omega},...parts]})
const query=(text:string,previous?:Chalk,context=''):Inquiry=>({text,context,previous,zh:true,id:'task'})
function plan(text:string,previous?:Chalk,context=''){
  const proposal=engine.plan(query(text,previous,context))
  if(!proposal?.steps.length)throw Error(proposal?.why??text)
  let s=previous!
  for(const {do:x} of proposal.steps){
    s=x.type==='chalk'?x:preview(s,x)
    expect(engine.check(resolved(s))).toEqual([])
  }
  return s
}
function run(s:Chalk){
  const {net,state,degrees,time}=solve(resolved(s))
  if('problem' in state)throw Error(state.problem)
  return {net,r:state,degrees,time}
}
function close(a:C,b:C,d=9){
  expect(a[0]).toBeCloseTo(b[0],d)
  expect(a[1]).toBeCloseTo(b[1],d)
}

describe('phasors, branch orientation and timing',()=>{
  it('sets a positive sign for delivered current, giving real and reactive power',()=>{
    const s=scene([V,{...R,b:'B'},{...L,a:'B'}])
    const {net,r}=run(s)
    expect(net.shape).toBe('series')
    close(r.output.i,[1.2,-1.6])
    close(r.branch.get('V')!.i,[-1.2,1.6])
    close(r.output.power,[120,160])
    expect(r.output.lead).toBeCloseTo(-53.130102354)
    expect(mag(r.output.i)).toBeCloseTo(2)
    expect(mag(r.branch.get('R')!.v)).toBeCloseTo(60)
    expect(mag(r.branch.get('L')!.v)).toBeCloseTo(80)
    const sum=balance(net,r,net.source)
    expect(sum.kind).toBe('KVL')
    close(sum.terms.at(-1)!.end,[100,0])
    let power=0
    for(let i=0;i<net.end;i++){
      const angle=360*i/net.end
      power+=instantaneous(r.output.v,angle)*instantaneous(r.output.i,angle)
    }
    expect(power/net.end).toBeCloseTo(120,10)
  })
  it('uses the supplied peak, angular frequency, time and sine phase exactly',()=>{
    const s=plan('u=100√2 sin(100πt+π/6) V，R=30Ω、L=40mH、C=10μF 串联，t=5ms 时电流如何？')
    const {net,r,time,degrees}=run(s)
    expect(net.hz).toBeCloseTo(50,11)
    expect(time).toBe(.005)
    close(r.output.v,polar(100,-60))
    expect(instantaneous(r.output.v,degrees)).toBeCloseTo(50*Math.sqrt(6),10)
    const later=run(plan('t=3.123ms',s))
    expect(later.time).toBeCloseTo(.003123,13)
    expect(instantaneous(later.r.output.v,later.degrees)).toBeCloseTo(100*Math.SQRT2*Math.sin(100*Math.PI*.003123+Math.PI/6),9)
    expect(run(JSON.parse(JSON.stringify(s))).r.output).toEqual(r.output)
  })
  it('allows named nodes, reverse orientations and more than one source',()=>{
    const s=plan('V1(A,0)=10V, V2(B,0)=8V∠90°, R1(A,B)=3Ω, C1(B,0)=10uF, f=50Hz')
    const {net,r}=run(s)
    close(r.output.i,[10/3,-8/3])
    expect(inputRatio(net,r)).toBeUndefined()
    close(r.node.get('B')!,[0,8])
    const reverse=run(preview(s,{set:[{id:'R1',a:'B',b:'A'}]}))
    close(reverse.r.output.i,r.output.i)
    close(reverse.r.branch.get('R1')!.i,[-10/3,8/3])
    close(Array.from(r.branch.values()).reduce<C>((v,b)=>plus(v,b.power),zero),zero)
  })
  it('treats an ideal meter as a zero-ohm conductor or an open branch',()=>{
    const {r}=run(scene([V,{...R,a:'B'},{id:'A1',kind:'ammeter',a:'A',b:'B'},{id:'VM',kind:'voltmeter',a:'B',b:'0'}]))
    close(r.branch.get('A1')!.i,[100/30,0])
    close(r.branch.get('VM')!.i,zero)
    close(r.branch.get('VM')!.v,[100,0])
  })
  it('distinguishes balanced and barely unbalanced bridges without inventing a phase',()=>{
    const bridge=scene([V,e('R1','resistor',10,'A','B'),e('R2','resistor',20,'B'),
      e('R3','resistor',10,'A','C'),e('R4','resistor',20,'C'),e('M','capacitor',1e-4,'B','C')])
    const {net,r}=run(bridge)
    expect(net.tree).toBeUndefined()
    expect(r.branch.get('M')!.lead).toBeUndefined()
    expect(mag(r.branch.get('M')!.i)).toBe(0)
    const next=run(preview(bridge,{set:[{id:'R3',value:10.000000002}]}))
    expect(mag(next.r.branch.get('M')!.i)).toBeGreaterThan(1e-11)
  })
  it('checks KCL, KVL and power conservation with asymmetric bridge values',()=>{
    const s=plan('50 Hz，V1(A,0)=90V，R1(A,B)=10Ω，R2(B,0)=20Ω，C1(A,C)=10μF，L1(C,0)=0.3H，R3(B,C)=4Ω')
    const {net,r}=run(s)
    const b=net.edges.find(e=>e.id==='R3')!
    for(const type of ['KVL','KCL'] as const){
      const sum=balance(net,r,b,type)
      expect(sum.kind).toBe(type)
      close(sum.terms.at(-1)!.end,sum.result,8)
    }
    for(const p of net.edges){
      close(minus(r.node.get(p.a)!,r.node.get(p.b)!),r.branch.get(p.id)!.v)
    }
    close(Array.from(r.branch.values()).reduce<C>((v,b)=>plus(v,b.power),zero),zero,8)
  })
})

describe('resonance, boundaries and frequency response',()=>{
  it('keeps nonzero inductor and capacitor currents at parallel antiresonance',()=>{
    const {net,r}=run(scene([V,...parallel]))
    close(r.branch.get('L')!.i,[0,-2.5])
    close(r.branch.get('C')!.i,[0,2.5])
    expect(mag(r.output.i)).toBe(0)
    expect(r.output.lead).toBeUndefined()
    expect(inputRatio(net,r)).toBe('open')
    const sum=balance(net,r,net.source)
    expect(sum.kind).toBe('KCL')
    close(sum.terms.at(-1)!.end,zero)
    expect(net.resonance?.band).toBeUndefined()
    const near=response(net,net.hz*(1+1e-9))
    expect('output' in near&&near.output.lead).toBe(90)
  })
  it('does not mistake a high-impedance parallel branch for a huge finite total resistance',()=>{
    const {net,r}=run(scene([V,{...R,b:'B'},{...L,a:'B'},{...C0,a:'B'}]))
    expect(net.shape).toBe('network')
    expect(inputRatio(net,r)).toBe('open')
    close(r.branch.get('R')!.v,zero)
    close(r.branch.get('L')!.i,[0,-2.5])
  })
  it('rejects finite readings for divergent ideal drives, but permits the dual tests',()=>{
    expect(solve(scene([V,...series])).state).toMatchObject({problem:'short'})
    expect(solve(scene([I,...parallel])).state).toMatchObject({problem:'open'})
    const a=run(scene([port,...series])),b=run(scene([port,...parallel]))
    expect(a.r.test).toBe('A')
    expect(inputRatio(a.net,a.r)).toEqual([0,0])
    expect(b.r.test).toBe('V')
    expect(inputRatio(b.net,b.r)).toBe('open')
    close(run(scene([I,...series])).r.output.v,zero)
  })
  it('puts analytic resonance and half-power values on the plot and breaks ideal poles',()=>{
    const scene=plan('RLC串联谐振')
    const {net,r}=run(scene)
    expect(net.hz).toBeCloseTo(1/(tau*Math.sqrt(.04*.0001)),10)
    const chart=sweep(net,net.source)
    expect(chart.anchor).toBeCloseTo(1/3)
    for(const f of net.resonance!.band!){
      expect(chart.points.find(p=>p.hz===f)!.value).toBeCloseTo(mag(r.output.i)/Math.SQRT2,10)
    }
    const pole=solve(plan('交流电源 100 V，ω=100 rad/s，L=400 mH，C=250 μF 串联'))
    expect(sweep(pole.net,pole.net.source).anchor).toBeUndefined()
    const current=run(plan('并联 LC 还有 30 Ω 的并联电阻，ω=100rad/s，L=400mH，C=250μF，2A 电流源'))
    expect(current.net.resonance!.band?.length).toBe(2)
    expect(mag(current.r.output.v)).toBeCloseTo(60)
  })
  it('reports incompatible sources, bad values and floating branches',()=>{
    for(const s of [
      scene([V,{...R,value:-4}]),scene([V,R],0),scene([V,{...C0,value:0}]),
      scene([V,{...V,id:'V2',value:101},R]),scene([V,{...R,a:'orphan',b:'floating'}]),
      scene([V,{...R,id:'V'}]),scene([V,{...R,b:'A'}]),
      scene([V,{...R,phase:7}]),scene([V,{...R,kind:'diode'}]),scene([V,{...port,id:'p'},R]),
    ])expect(engine.check(s)).not.toEqual([])
  })
})

describe('on-demand problems, edits and conservative checks',()=>{
  const given='220V，50Hz 的交流电源接串联 RLC，R=40Ω，L=0.3H，C=20μF，电流超前还是滞后？'
  it('handles specified reactance, grouped wiring, examples and topic cues',()=>{
    const a=run(plan('电阻30Ω，感抗40Ω，串联在 100V 50Hz 上'))
    close(a.r.output.i,[1.2,-1.6])
    const b=run(plan('求 1 kHz 交流输入阻抗，R=10Ω 串联 (L=2 mH∥C=50μF)'))
    expect(b.net.shape).toBe('network')
    expect(b.r.test).toBe('V')
    expect(b.net.tree?.kind).toBe('series')
    const c=run(plan('R1 和 C1 并联后，与 R2 串联。R1=47Ω，R2=1kΩ，C1=330nF，U=5V，f=10kHz'))
    expect(c.net.edges.find(e=>e.id==='C1')!.b).toBe(c.net.edges.find(e=>e.id==='R1')!.b)
    for(const text of ['RLC串联谐振','相量法','交流电功率因数','RC低通滤波器的幅频响应','Resonance in a parallel LC tank']){
      expect(plan(text).example).toBe(true)
    }
    expect(run(plan('谁的电流滞后？',undefined,given)).net.source.value).toBe(220)
  })
  it('targets the requested branch, referenced node and unloaded first-order cutoff',()=>{
    const c=plan('RC低通滤波器，输入1V，R=1kΩ，C=0.1μF，电容两端输出是多少？')
    const {net,r}=run(c)
    expect(net.target.id).toBe('C')
    expect(net.hz).toBeCloseTo(1e4/tau,8)
    close(r.branch.get('C')!.v,[.5,-.5])
    const l=run(plan('RL高通，R=2Ω，L=100mH'))
    expect(l.net.hz).toBeCloseTo(20/tau)
    expect(sweep(l.net,l.net.target).anchor).toBeCloseTo(Math.SQRT1_2)
    const p=engine.plan(query('V(A,0)=10V，R(A,B)=20Ω，L(B,0)=0.01H，C(B,0)=10μF，f=1kHz，求 B 节点电压'))
    expect(p?.steps.at(-1)?.say).toContain('U(B)')
    expect(plan('R=100Ω与L=20mH串联，频率1kHz，U=10V，电感两端电压是多少').focus).toEqual(['L'])
    expect(engine.plan(query('RC高通，R=1kΩ，C=1μF，输出取电容两端'))?.why).toBeTruthy()
  })
  it('edits the same topology and keeps bindings and source values',()=>{
    const a=plan(given)
    expect(a.example).toBeUndefined()
    a.parts[0]!.hz='$f'
    a.vars=[{name:'f',min:1,max:2000,step:10,value:50}]
    const b=plan('把频率改成75Hz',a)
    expect(b.parts[0]!.hz).toBe('$f')
    expect(b.vars![0]!.value).toBe(75)
    expect(a.vars![0]!.value).toBe(50)
    const c=plan('再给 L 并联 20 Ω',b),r=run(c)
    expect(r.net.edges.at(-1)).toMatchObject({id:'R1',kind:'resistor',value:20,a:'B',b:'C'})
    expect(r.net.source.value).toBe(220)
    expect(run(plan('给电感并联一只10Ω的电阻',a)).net.edges.at(-1)).toMatchObject({a:'B',b:'C',value:10})
    expect(run(plan('正弦稳态，U=10V，ω=1000 rad/s，R=10 Ω，C=100μF串联，再给 C 并联一只 20Ω电阻')).net.edges.at(-1)).toMatchObject({a:'B',b:'0',value:20})
    expect(engine.score(query('如果第二个波源频率加倍',a))).toBe(0)
    expect(engine.score(query('What if the graph is empty?',a))).toBe(0)
    const d=plan('把R1改接到B与地之间',c)
    expect(run(d).net.edges.at(-1)).toMatchObject({id:'R1',a:'B',b:'0'})
    expect(run(plan('移除R1',d)).net.edges.length).toBe(4)
    expect(run(plan('把整个电路改为并联',a)).net.shape).toBe('parallel')
    expect(run(plan('double the inductance',a)).net.edges.find(e=>e.id==='L')!.value).toBe(.6)
    expect(run(plan('频率翻倍',a)).net.hz).toBe(100)
  })
  it('allows legitimate partial drawings, checks frequency, AC amplitude and topology',()=>{
    const s=plan(given),q=query(given)
    expect(conflict(q,s)).toBeUndefined()
    const partial=scene([e('V','source',220),e('R','resistor',40)],tau*50)
    expect(conflict(q,partial)).toBeUndefined()
    expect(conflict(q,preview(s,{set:[{id:'f',hz:60}]}))).toMatch(/f/)
    expect(conflict(q,preview(s,{set:[{id:'V',amplitude:'peak'}]}))).toMatch(/V/)
    expect(conflict(q,plan('把电路改为并联',s))).toMatch(/接法/)
    expect(conflict(query('把电感换成50mH',s),s)).toMatch(/L/)
  })
  it('never fabricates unknown values, multiple frequencies or incompatible topology',()=>{
    for(const text of [
      '交流 220V 50Hz，R=30Ω，L=40mH，电流是多少？',
      '交流电，电阻10Ω串联电感40mH，100V',
      'RLC 串联，R=30Ω，L=10mH，f=100Hz',
      '串联谐振，电阻R=10Ω，频率50Hz 和 100Hz 的两个源',
    ])expect(engine.plan(query(text))?.why).toBeTruthy()
    for(const text of ['充电过程和RC时间常数','不要画图，交流电路','三相异步电机','图像卷积','RLC 瞬态','运放反相比例'])
      expect(engine.score(query(text))).toBe(0)
  })
})
