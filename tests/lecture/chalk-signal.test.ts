import { describe, expect, it } from 'vitest'
import { conflict, engine } from '../../src/model/lecture/chalk/signal.js'
import { preview, resolved } from '../../src/model/lecture/chalk/signal-revise.js'
import { solve, products } from '../../src/model/lecture/chalk/signal-solve.js'
import { sampled } from '../../src/model/lecture/chalk/signal-read.js'
import type { Chalk, Inquiry, Part } from '../../src/model/lecture/chalk/types.js'

const scene=(...parts:Part[]):Chalk=>({type:'chalk',id:'board',domain:'signal',parts})
const query=(text:string,previous?:Chalk,context=''):Inquiry=>({text,id:'wires',previous,zh:true,context})
const read=(text:string,previous?:Chalk,context='')=>{
  const p=engine.plan(query(text,previous,context))
  if(!p?.steps.length)throw Error(p?.why??text)
  const d=p.steps[0]!.do
  return d.type==='chalk'?d:preview(previous!,d)
}
const build=(text:string)=>solve(read(text))
const bits=(id:string,bits:string):Part=>({kind:'bits',id,bits})
const time=(steps:number,dt:number):Part=>({kind:'time',id:'axis',steps,dt})
const values=(s:Chalk,k:string)=>solve(resolved(s)).wire.get(k)
const q:Part={id:'Q',kind:'dff',input:'D',clock:'C',initial:0}
describe('signal | a common grid and a circuit of named, editable tracks',()=>{
  it('generates every binary gate from its inputs, including three-valued behavior',()=>{
    for(const [gate,y] of [['与门','0001'],['或门','0111'],['异或门','0110'],['同或门','1001'],['与非门','1110'],['或非门','1000']] as const){
      expect(build(gate).wire.get('Y')!.join('')).toBe(y)
    }
    const t=solve(scene(bits('D','00110'),bits('C','00110'),q,bits('off','0'),
      {id:'Y',kind:'and',inputs:['Q','off']}))
    expect(t.wire.get('Q')).toEqual([0,0,null,null,null])
    expect(t.wire.get('Y')).toEqual([0,0,0,0,0])
  })
  it('samples every old Q before propagating a shared edge, even in a loop',()=>{
    const network=[bits('C','001100110011'),{id:'D',kind:'not',input:'Q'},q,{...q,id:'next',input:'Q'}] satisfies Part[]
    const a=solve(scene(...network)),b=solve(scene(...network.reverse()))
    expect(a.wire.get('Q')).toEqual(b.wire.get('Q'))
    expect(a.wire.get('Q')!.join('')).toBe('001111000011')
    expect(a.wire.get('next')!.join('')).toBe('000000111100')
  })
  it('does not invent a learner’s unknown initial state; flags an unresolved edge and recovers',()=>{
    const t=build('D触发器，CLK=0011001100，D=0011100000')
    expect(t.wire.get('Q')).toEqual([null,null,null,null,null,null,0,0,0,0])
    expect(engine.study(read('D=00110 CLK=00110'),true).prediction).toBeUndefined()
    expect(build('D=01110 CLK=00110').atWire('Q')).toBe(1)
  })
  it('combines gates from a new expression and permits changing a gate without renumbering its wires',()=>{
    const s=read('A=0101 B=1100 C=0100 Y=(A&B)|!C')
    expect(values(s,'Y')).toEqual([1,1,1,1])
    const p=read('把Y改为异或门',s)
    expect(p.parts.find(v=>v.id==='Y')?.kind).toBe('xor')
    expect(p.parts.find(v=>v.id==='Y')?.inputs).toEqual(['g','g1'])
    const r=read('把Y的第2路输入改接C',p)
    expect(values(r,'Y')).toEqual([0,0,0,0])
    expect(values(s,'Y')).toEqual([1,1,1,1])
    expect(values(read('把A改为0000',r),'Y')).toEqual([0,1,0,0])
  })
  it('switches an example loop to open and back using only graph edits; honors an explicit requested tick',()=>{
    const all=engine.plan(query('一阶负反馈控制'))!.steps
    let s=all[0]!.do as Chalk
    const initial=solve(s)
    expect(s.example).toBe(true)
    const points:number[]=[]
    for(const step of all.slice(1)){
      if(step.do.type!=='revise')throw Error('expected an edit')
      s=preview(s,step.do)
      points.push(solve(s).atWire('y')!)
    }
    expect(points[0]!).toBeGreaterThan(initial.atWire('y')!)
    expect(points[1]).toEqual(initial.atWire('y'))
    expect(build('D flip-flop with D=0111 and CLK=0011.').atWire('Q')).toBe(1)
    expect(read('D触发器 D=0111 CLK=0011，n=3 时的输出').at).toBe(3)
  })
  it('supports negative-clock sampling, concept examples and precise follow-ups',()=>{
    const s=read('D触发器')
    expect(s.example).toBe(true)
    expect(engine.study(s,true).prediction?.choices).toEqual(['0','1'])
    expect(solve(read('改成下降沿',s)).edges.get('Q')).toEqual([4,8,12])
    expect(read('停在 n=3',s).at).toBe(3)
    expect(values(read('Q初值改为1',s),'Q')?.[0]).toBe(1)
    expect(solve(read('D=0110，CLK=0011',undefined,'D触发器')).atWire('Q')).toBe(1)
  })
  it('rejects missing ports, mismatched streams, direct loops and data beyond the time window',()=>{
    for(const s of [scene({id:'y',kind:'not',input:'y'}),scene({id:'y',kind:'not',input:'z'}),
      scene({id:'x',kind:'step',value:2},{id:'y',kind:'not',input:'x'}),
      scene({id:'y',kind:'clock',period:3,high:4}),
      scene(time(513,.1),bits('x','11')),scene(bits('x','1102')),scene({id:'m',kind:'cos',freq:20})])
      expect(engine.check(s).length).toBeGreaterThan(0)
    for(const s of ['与门 A=0111 B=001','D触发器 D=0110','PWM 2kHz','SPI mode 4, 0xF3','BPSK 0110 100 kHz','单位负反馈 Kp=3'])
      expect(engine.plan(query(s))?.why,s).toBeTruthy()
    for(const s of ['卷积神经网络','工作压力','CMOS反相器','电影推荐','不画图只要文字，讲讲异或门'])
      expect(engine.score(query(s)),s).toBe(0)
  })
  it('distinguishes an explicit mismatch from an unfinished construction, without mutating it',()=>{
    const text='A=0110 B=1101 XOR gate',s=read(text)
    const raw=JSON.stringify(s)
    expect(conflict(query(text),scene(s.parts[0]!))).toBeUndefined()
    expect(conflict(query(text),s)).toBeUndefined()
    expect(JSON.stringify(s)).toBe(raw)
    expect(conflict(query(text),scene(bits('A','0100')))).toBeTruthy()
    expect(conflict(query(text),read('与门 A=0110 B=1101'))).toBeTruthy()
    expect(conflict(query('把A改为1111',s),s)).toBeTruthy()
    expect(conflict(query('PWM 20kHz 30%'),read('PWM 20kHz 40%'))).toBeTruthy()
  })
})
describe('signal | waveform, filter and loop arithmetic',()=>{
  it('keeps the requested pulse width, duty and SI period when changing resolution',()=>{
    const t=build('矩形脉冲从2ms开始，宽度5ms')
    expect(t.dt!*t.at).toBeCloseTo(.002,12)
    expect(t.wire.get('P')!.filter(x=>x===1).length*t.dt!).toBeCloseTo(.005,12)
    const s=read('PWM 12.5kHz 30%'),r=solve(read('占空比改为52.5%',s))
    expect(Number(r.byId.get('PWM')!.period)*r.dt!).toBeCloseTo(1/12500,14)
    expect(r.wire.get('PWM')!.filter(x=>x===1).length/(r.end+1)).toBeCloseTo(.525,12)
    expect(build('PWM 0%').wire.get('PWM')!.every(x=>x===0)).toBe(true)
    expect(build('PWM 100%').wire.get('PWM')!.every(x=>x===1)).toBe(true)
  })
  it('folds finite sequences, includes the last overlap and commutes',()=>{
    const t=build('离散卷积 x[n]=[1,3,-2,1] h[n]=[2,-1,1]')
    expect(t.wire.get('y')).toEqual([2,5,-6,7,-3,1])
    expect(build('linear convolution x=[2,-1,1] h=[1,3,-2,1]').wire.get('y')).toEqual(t.wire.get('y'))
    expect(products(t,t.byId.get('y')!,2).map(a=>a.term)).toEqual([1,-3,-4])
    const r=read('把h改成[1,0]',read('离散卷积'))
    expect(values(r,'y')).toEqual([2,1,-1,2,0])
  })
  it('shares causal filtering with FIR, IIR and a separately assembled delayed feedback loop',()=>{
    expect(build('FIR x=[0,1,0] b=[1,-1]').wire.get('y')).toEqual([0,1,-1,0])
    const t=build('IIR x=[1,0,0,0] b=[2] a=[2,-1]')
    expect(t.wire.get('y')).toEqual([1,.5,.25,.125])
    expect(solve(scene({id:'x',kind:'seq',values:[1,0,0,0]},
      {id:'z',kind:'delay',lag:1,input:'y'},{id:'y',kind:'sum',inputs:['x','z'],weights:[1,.5]})).wire.get('y')).toEqual(t.wire.get('y'))
  })
  it('solves continuous affine feedback exactly and retains a true integrator at the stability boundary',()=>{
    const s=read('单位负反馈 G(s)=2/(3s+1)，Kp=4'),t=solve(s)
    expect(t.atWire('y',20)).toBeCloseTo(8/9*(1-Math.exp(-1)),12)
    expect(t.atWire('e',20)!+t.atWire('y',20)!).toBeCloseTo(1,12)
    expect(solve(read('断开反馈',s)).atWire('y',20)).toBeCloseTo(8*(1-Math.exp(-1/9)),12)
    expect(build('正反馈控制 G(s)=1/(2s+1)').atWire('y',20)).toBeCloseTo(1,12)
    expect(build('一阶系统 K=4，时间常数50ms').atWire('y',20)).toBeCloseTo(4*(1-Math.exp(-1)),12)
    expect(solve(read('τ=0.2s',s)).byId.get('y')!.tau).toBe(.2)
  })
  it('separates held-input evolution from continuous feedback; preserves named variable bindings',()=>{
    const p=scene(time(4,.25),{id:'u',kind:'step',value:2},
      {id:'y',kind:'lag',input:'u',gain:.5,tau:2},{id:'z',kind:'integral',input:'u'})
    const t=solve(p)
    expect(t.atWire('y')).toBeCloseTo(1-Math.exp(-.375),12)
    expect(t.atWire('z')).toBeCloseTo(1.5,12)
    const s=read('一阶负反馈控制')
    s.vars=[{name:'K',min:0,max:8,value:2,step:.2}]
    s.parts.find(x=>x.kind==='gain')!.gain='$K'
    const edited=read('Kp=3.3',s)
    expect(edited.parts.find(x=>x.kind==='gain')!.gain).toBe('$K')
    expect(edited.vars![0]!.value).toBe(3.3)
    expect(s.vars[0]!.value).toBe(2)
  })
  it('preserves harmonic quadrants and reads the value at t=0 for a sample-and-hold',()=>{
    const t=build('正弦波采样，信号2kHz，采样率8kHz，初相90度')
    expect(sampled(t,t.byId.get('y')!,t.end)).toEqual([1,0,-1,0,1,0,-1,0,1])
    expect(t.atWire('y',11)).toBe(1)
    expect(t.atWire('y',12)).toBe(0)
  })
})
describe('signal | digital communication and embedded timing built from wires',()=>{
  it('decodes the same word on all four SPI modes, changing both the phase and polarity',()=>{
    for(let m=0;m<4;m++){
      const t=build('SPI mode '+m+' 0xA7 2MHz')
      expect(t.atWire('SCK',0)).toEqual(m>>1)
      expect(t.edges.get('RX')![0]).toEqual(m%2?4:2)
      expect(t.byId.get('RX')!.edge).toBe([0,3].includes(m)?'rise':'fall')
      expect(sampled(t,t.byId.get('RX')!,t.end).join('')).toBe('10100111')
      expect(t.dt).toBe(1/8e6)
    }
    const changed=solve(read('换成模式2',read('SPI mode 3 0xA7')))
    expect(changed.edges.get('RX')![0]).toBe(2)
    expect(changed.byId.get('RX')!.edge).toBe('fall')
  })
  it('uses actual LSB order, parity and midpoint timing without adding a serial clock wire',()=>{
    const t=build('UART 8E1 波特率115200 发送0x75')
    expect(t.dt!*8).toBeCloseTo(1/115200,14)
    expect(t.edges.get('RX')![0]).toBe(12)
    expect(sampled(t,t.byId.get('RX')!,t.end).join('')).toBe('0'+'10101110'+'1'+'1')
    expect(build('UART 9600 8N1 0xB3').dt).toBeCloseTo(1/76800,14)
  })
  it('multiplies the specified carrier in BPSK and OOK instead of swapping a trace',()=>{
    const a=build('BPSK 0110，码率500 bps，载波1kHz'),b=build('OOK 0110')
    expect(a.atWire('s',0)).toBe(1)
    expect(a.atWire('s',24)).toBe(-1)
    expect(a.atWire('s',30)).toBe(1)
    expect(b.atWire('s',0)).toBe(0)
    expect(b.atWire('s',16)).toBe(1)
  })
})
