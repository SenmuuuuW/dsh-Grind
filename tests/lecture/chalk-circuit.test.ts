import { describe, expect, it } from 'vitest'
import { solve, read } from '../../src/model/lecture/chalk/circuit-solve.js'
import { engine, conflict } from '../../src/model/lecture/chalk/circuit.js'
import { preview, resolve } from '../../src/model/lecture/chalk/circuit-revise.js'
import { resistance as r, supplyPart as v } from '../../src/model/lecture/chalk/circuit-values.js'
import type { Chalk, Inquiry, Part } from '../../src/model/lecture/chalk/types.js'

const draw=(...parts:Part[]):Chalk=>({id:'net',domain:'circuit',parts,type:'chalk'})
const q=(text:string,previous?:Chalk,context=''):Inquiry=>({id:'board',text,context,previous,zh:/[\u4e00-\u9fff]/.test(text)})
const ask=(text:string,previous?:Chalk,context='')=>{
  const a=engine.plan(q(text,previous,context))
  expect(a?.steps.length,a?.why??text).toBeGreaterThan(0)
  let scene=previous
  for(const {do:d} of a!.steps){
    scene=d.type==='chalk'?d:preview(scene!,d)
    expect(engine.check(scene),text).toEqual([])
  }
  return scene!
}

describe('现场命名电路的模型与适用条件',()=>{
  it('signs, KCL and power balance survive a non-series multi-source network',()=>{
    const d=draw(v(11.5,'V1','p'),v(-3,'V2','q'),r(1400,'a','p','X'),r(2700,'b','q','X'),
      {kind:'current',id:'j',a:'X',b:'0',value:.0015},r(3500,'c','X','0'))
    const s=solve(d)
    const x=(11.5/1400-3/2700-.0015)/(1/1400+1/2700+1/3500)
    expect(s.potential.get('X')).toBeCloseTo(x,10)
    const b=(id:string)=>s.branch.get(id)!
    expect(b('a').i+b('b').i).toBeCloseTo(b('c').i+.0015,11)
    expect([...s.branch.values()].reduce((total,p)=>total+p.i*p.v,0)).toBeCloseTo(0,13)
    expect(solve({...d,parts:[...d.parts].reverse()}).potential.get('X')).toBeCloseTo(x,11)
  })
  it('current directions, an ideal meter, and an opened branch',()=>{
    const d=draw(v(4.5),r(3,'load','P','mid'),{id:'A',kind:'ammeter',a:'0',b:'mid'},{id:'U',kind:'voltmeter',a:'P',b:'mid'})
    const s=solve(d)
    expect(s.branch.get('A')!.i).toBeCloseTo(-1.5)
    expect(s.branch.get('U')).toEqual({v:4.5,i:0})
    const open=preview(d,{type:'revise',target:d.id,drop:['A'],add:[{kind:'switch',id:'S',a:'mid',b:'0',closed:false}]})
    expect(read(solve(open))).toBeCloseTo(0)
  })
  it('rejects singular loops, missing pins, unsupported combinations and malformed quantities',()=>{
    const cap={id:'C',kind:'capacitor',a:'A',b:'0',value:2e-6,initial:0}
    for(const d of [draw(v(5),{kind:'wire',a:'P',b:'0',id:'short'}),draw(v(5),r(4,'R','X','Y')),
      draw(v(5),r(-1,'R','P','0')),draw(v(5),v(6,'V2')),draw(v(5),cap,{...cap,id:'C2'}),
      draw(v(1),{id:'R',kind:'resistor',a:'P',value:5}),draw(v(1),r(1/0,'R','P','0')),
      draw(v(9),{...r(4,'R','P','0'),current:7}),draw(v(8),{id:'U',kind:'opamp',a:'out',plus:'out',minus:'P'}),
      draw(v(9),{id:'D',kind:'diode',a:'P',b:'0',value:.7})]){
      expect(engine.check(d).length,JSON.stringify(d)).toBeGreaterThan(0)
    }
  })
  it('solves a capacitor connected across a loaded divider at any instant, including a falling transient',()=>{
    const d=draw(v(9),r(1500,'R1','P','A'),r(3000,'R2','A','0'),{kind:'capacitor',a:'A',b:'0',id:'C',value:.00022,initial:8,time:1.1})
    const a=solve({...d,at:0}),b=solve({...d,at:20})
    expect(read(a)).toBeCloseTo(8,12)
    expect(b.rc!.tau).toBeCloseTo(.22,10)
    expect(b.rc!.final).toBeCloseTo(6,11)
    expect(read(b)).toBeCloseTo(6+2/Math.E,11)
    expect(b.branch.get('C')!.i).toBeCloseTo(-.002/Math.E,12)
    expect(solve({...d,at:20})).toEqual(b)
  })
  it('clipping breaks the virtual short and recovers under linear feedback',()=>{
    const d=draw(v(.2,'Vin','IN'),r(1200,'Rin','IN','N'),r(9600,'Rf','N','O'),
      {id:'U',kind:'opamp',plus:'0',minus:'N',a:'O',low:-4,high:8})
    expect(read(solve(d))).toBeCloseTo(-1.6)
    expect(solve(d).potential.get('N')).toBe(0)
    const boundary=(vin:number)=>solve(preview(d,{type:'revise',target:d.id,set:[{id:'Vin',value:vin}]}))
    expect(boundary(.5).amplifier?.rail).toBe('linear')
    expect(boundary(.50000000001).amplifier?.rail).toBe('low')
    expect(read(boundary(1e-9))).toBeCloseTo(-8e-9,16)
    const c=solve(preview(d,{type:'revise',target:d.id,set:[{id:'Vin',value:2}]}))
    expect(c.amplifier!.ideal).toBeCloseTo(-16)
    expect(c.amplifier!.rail).toBe('low')
    expect(read(c)).toBe(-4)
    expect(c.potential.get('N')).toBeGreaterThan(0)
  })
  it('uses the actual drop in the off state and respects a specified zero-drop diode',()=>{
    const rect=(input:number,vf:number)=>solve(draw(v(input),r(250,'R','P','D'),{id:'D1',kind:'diode',a:'D',b:'0',value:vf}))
    const off=rect(.5,.6)
    expect(off.conducting).toBe(false)
    expect(off.branch.get('D1')!.v).toBeCloseTo(.5)
    expect(read(rect(2.1,.6))).toBeCloseTo(.006)
    expect(read(rect(2.1,0))).toBeCloseTo(2.1/250)
  })
})

describe('根据原题或前一张电路接着搭',()=>{
  it('treats a topic differently from a problem missing its conditions',()=>{
    for(const text of ['串联电路','电流分流','基尔霍夫定律','RC电路','电桥平衡','反相放大器','同相放大器','电压跟随器','电流表和电压表']){
      const a=engine.plan(q(text))
      expect(a?.steps[0]?.do,text).toMatchObject({type:'chalk',example:true})
      expect(a!.steps[0]!.say).toContain('例子')
      ask(text)
    }
    const p=engine.plan(q('并联电路'))!
    expect(p.steps[1]?.do).toMatchObject({type:'revise',add:[{kind:'resistor'}]})
    for(const text of ['串联电路里 R1=1 kΩ、R2=4 kΩ，求实际电流','RC 充电 R=2kΩ，C=1μF，电源6V',
      '电阻R1=3Ω和R2=6Ω，接6V电源','反相放大器，输入电压1V','同相放大器，输入电压1V，R1=2kΩ，R2=4kΩ']){
      expect(engine.plan(q(text))?.steps,text).toEqual([])
    }
    for(const text of ['需求弹性','链表串联','并行计算','交流电路的感抗','RC 低通滤波器的截止频率']){
      expect(engine.score(q(text)),text).toBeLessThan(2)
    }
  })
  it.each([
    ['6 V 电源，2 Ω 串联（3 Ω 并联 6 Ω），求 6 Ω 支路的电流。',.5],
    ['两支电阻 3Ω 和 6Ω 并联后串联 4Ω，电源电压 10V，求 6Ω 的电流。',10/18],
    ['10 V through a 1 kΩ resistor into a 10 µF capacitor initially at 0 V. Voltage after 10 ms?',10*(1-1/Math.E)],
    ['12V 电源，220 Ω 和 470 Ω 电阻串联，总电流？',12/690],
    ['4Ω 和 8Ω 并联，再串 2Ω，电源9V',9/(8/3+2)],
    ['两个 5 欧电阻并联之后等效电阻多少',2.5],
    ['A 3.3 V battery feeds 1.2 kΩ and 680 Ω resistors in series.',3.3/1880],
    ['V1(A,0)=9V, R1(A,B)=2Ω, R2(B,0)=4Ω',1.5],
    ['同相放大器，接地电阻 5 kΩ，反馈电阻 20 kΩ，输入 3 V，供电 ±12 V',12],
    ['An inverting amplifier: Rin = 1 kΩ, Rf = 4.7 kΩ, input = 120 mV.',-.564],
    ['RC充电, R=2kΩ, C=1uF，电源5V，初始电压0V，1 ms后是什么？',5*(1-Math.exp(-.5))],
    ['一个 4.7µF 的电容初始电压 8V，经 2.2kΩ 电阻放电，经过 4 ms 电压多少？',8*Math.exp(-4/10.34)],
  ])('%s',(text,answer)=>{
    const scene=ask(text)
    expect(scene.example).not.toBe(true)
    expect(read(solve(scene))).toBeCloseTo(answer,9)
    expect(engine.study(scene,true).prediction!.value).toBeCloseTo(answer,9)
  })
  it('opening one path raises the current through another without mutating the saved lesson',()=>{
    const d=ask('一个6 V电压源，2Ω 串联 (3Ω ∥ 6Ω)，总电流是多少')
    const before=JSON.stringify(d)
    const opened=ask('断开3Ω那条支路',d)
    expect(read(solve(d))).toBeCloseTo(1.5)
    expect(read(solve(opened))).toBeCloseTo(.75)
    expect(solve(d).branch.get('R3')!.i).toBeCloseTo(.5)
    expect(solve(opened).branch.get('R3')!.i).toBeCloseTo(.75)
    expect(read(solve(ask('重新闭合R2',opened)))).toBeCloseTo(1.5)
    const shifted=ask('断开 3Ω 支路，求 6Ω 支路的电流',d)
    expect(solve(shifted).net.target.id).toBe('R3')
    expect(read(solve(shifted))).toBeCloseTo(.75)
    expect(JSON.stringify(d)).toBe(before)
  })
  it('changes the network, not just a caption, and preserves a named variable',()=>{
    const d=ask('电源8V，R1=3欧，R2=5欧串联')
    expect(read(solve(ask('换成并联',d)))).toBeCloseTo(8/3+8/5)
    expect(read(solve(ask('在 R2 两端再并一个5Ω电阻',d)))).toBeCloseTo(8/5.5)
    const tied=draw(v(9),{kind:'resistor',a:'P',b:'A',value:'$R',id:'R1'},r(5,'R2','A','0'))
    tied.vars=[{name:'R',value:4,min:1,max:50,step:1}]
    const next=engine.plan(q('把R1换成 13Ω',tied))!
    expect(next.steps[0]!.do).toMatchObject({type:'revise',vars:[{name:'R',value:13}]})
    expect(read(solve(resolve(tied)))).toBeCloseTo(1)
  })
  it('checks named values, groups and amplifier polarity while allowing correct partial drawings and renamed pins',()=>{
    const question=q('电源 8V，R1=3Ω，R2=5Ω 串联')
    expect(conflict(question,draw(v(8),r(3,'R1','P','0')))).toBeUndefined()
    expect(conflict(question,draw(v(8,'V','X'),r(3,'A','X','B'),r(5,'C','B','0')))).toBeUndefined()
    expect(conflict(question,draw(v(8),r(3,'R1','P','0'),r(5,'R2','P','0')))).toBeTruthy()
    expect(conflict(question,draw(v(8),r(4,'R1','P','A'),r(5,'R2','A','0')))).toBeTruthy()
    expect(conflict(q('反相放大器, Rin=1kΩ, Rf=4kΩ, 输入1V'),ask('同相放大器, Rg=1kΩ, Rf=4kΩ, 输入1V'))).toBeTruthy()
  })
})
