import { describe, expect, it } from 'vitest'
import type { Chalk, Inquiry, Part } from '../../src/model/lecture/chalk/types.js'
import { conflict, engine } from '../../src/model/lecture/chalk/quantum.js'
import { boltzmann, charge } from '../../src/model/lecture/chalk/quantum-base.js'
import { equilibrium, thermal } from '../../src/model/lecture/chalk/quantum-thermal.js'
import { chance, fringe, recombine, rotate, sequence } from '../../src/model/lecture/chalk/quantum-evolve.js'
import { dot, length, normalize, Y, Z, type V } from '../../src/model/lecture/chalk/quantum-program.js'
import { preview, resolved } from '../../src/model/lecture/chalk/quantum-revise.js'
import { reading } from '../../src/model/lecture/chalk/quantum-solve.js'

const scene=(parts:Part[]):Chalk=>({id:'s',domain:'quantum',type:'chalk',parts})
const query=(text:string,previous?:Chalk,context=''):Inquiry=>({text,previous,context,zh:true,id:'new'})
function plan(text:string,previous?:Chalk){
  const q=query(text,previous),r=engine.plan(q)
  if(!r?.steps.length)throw Error(r?.why??text)
  const frames:Chalk[]=[]
  let t=previous
  for(const {do:a} of r.steps){
    t=a.type==='revise'?preview(t!,a):a
    expect(engine.check(resolved(t))).toEqual([])
    frames.push(t)
  }
  return frames
}
const initial=(text:string,previous?:Chalk)=>plan(text,previous)[0]!
const levels=[{id:'a',energy:0,g:1},{id:'b',energy:Math.log(2),g:2}]

describe('canonical states and degeneracy',()=>{
  it('sums states before comparing levels and differentiates mean energy',()=>{
    const t=equilibrium(levels,1,1),h=1e-5
    expect(t.reducedZ).toBe(2)
    expect(t.levels[1]).toMatchObject({p:.5,single:.25})
    expect(t.mean).toBeCloseTo(Math.log(2)/2,14)
    expect(t.heat).toBeCloseTo(Math.log(2)**2/4,14)
    expect(t.heat).toBeCloseTo((equilibrium(levels,1,1+h).mean-equilibrium(levels,1,1-h).mean)/(2*h),9)
    expect(t.entropy).toBeCloseTo(1.5*Math.log(2),14)
  })
  it('retains zero-temperature degeneracies and avoids exp overflow for shifted spectra',()=>{
    const l=[...levels,{id:'c',energy:0,g:3}]
    const t=equilibrium(l,1,0)
    expect(t.levels.map(r=>r.p)).toEqual([.25,0,.75])
    expect(t.heat).toBe(0)
    expect(t.logZ).toBeCloseTo(Math.log(4))
    for(const energy of [-10000,10000]){
      const a=equilibrium(l.map(r=>({...r,energy:energy+r.energy})),1,1)
      expect(a.logZ).toBeCloseTo(Math.log(5)-energy,8)
      expect(a.levels[1]!.p).toBeCloseTo(.2,9)
      expect(a.mean-energy).toBeCloseTo(.2*Math.log(2),9)
    }
  })
  it('converts SI, mixed physical energies, and dimensionless inputs separately',()=>{
    const a=thermal(initial('E0=0 eV, E1=30 meV, E2=0.05 eV，温度为400K'))
    expect(a.unit).toBe('eV')
    expect(thermal(initial('E0=0 eV,E1=.02 MeV，T=300 K')).levels[1]!.energy).toBe(20000)
    expect(a.levels[1]!.energy).toBeCloseTo(.03)
    expect(a.levels[2]!.p/a.levels[0]!.p).toBeCloseTo(Math.exp(-charge*.05/(400*boltzmann)),13)
    const b=thermal(initial('E=[-ε,0,ε]，βε=2'))
    expect(b.temperature).toBe(.5)
    expect(b.levels[2]!.p/b.levels[1]!.p).toBeCloseTo(Math.exp(-2),13)
    expect(thermal(initial('E/k_B=[0,100,300] K，g=[1,2,4]，T从0到600K')).sample(50).temperature).toBe(300)
  })
  it('answers follow-ups in the same setup and keeps shared variables live',()=>{
    const a=initial('温度300K，三个能级分别为0、20、50 meV，简并度分别为1、2、4，求平均能量')
    a.parts[0]!.temperature='$T'
    a.vars=[{name:'T',value:300,min:0,max:700,step:10}]
    const b=initial('把温度改成455 K',a)
    expect(b.id).toBe(a.id)
    expect(b.parts[0]!.temperature).toBe('$T')
    expect(thermal(resolved(b))).toMatchObject({from:300,to:455})
    const c=initial('再加一个能级 0.08 eV，g=5',b)
    expect(thermal(resolved(c)).selected).toMatchObject({g:5,energy:80})
    expect(thermal(resolved(initial('把E1的简并度改为6',c))).selected.g).toBe(6)
    expect(thermal(resolved(initial('删除E1能级',c))).levels.map(l=>l.id)).toEqual(['E0','E2','E3'])
    expect(a.vars[0]!.value).toBe(300)
    const changed=thermal(resolved(initial('温度改成400 K时 E1 的概率',a)))
    expect(changed.temperature).toBe(400)
    expect(changed.levels[1]!.energy).toBeCloseTo(20)
  })
  it('conserves normalized weight and keeps named inputs in the student question',()=>{
    const text='E=[0,15,43] meV，g=[1,2,7], T=100 K',s=initial(text)
    const t=thermal(s)
    for(let i=0;i<=t.end;i++)expect(t.sample(i).levels.reduce((a,l)=>a+l.p,0)).toBeCloseTo(1,13)
    expect(conflict(query(text),{...s,parts:s.parts.slice(0,2)})).toBeUndefined()
    expect(conflict(query(text),preview(s,{set:[{id:'E1',energy:51}]}))).toMatch(/E1/)
    expect(conflict(query(text),preview(s,{set:[{id:'bath',temperature:200}]}))).toMatch(/T/)
    expect(engine.plan(query('两个能级为0、40，温度为300 K'))?.why).toMatch(/单位/)
    expect(engine.plan(query('E=[0,.02,.04] eV, T=300K'))?.steps[0]!.do).toMatchObject({domain:'quantum'})
  })
})

describe('ordered rotations and actual detector records',()=>{
  it('does not confuse measurement probabilities with positions or one outcome',()=>{
    const [a,b,c]=plan('初态 +z，绕 y 轴旋转 60°，沿 z 轴测量，重复 100 次，种子 13')
    const t=sequence(a!),single=sequence(b!),many=sequence(c!)
    expect(t.tally.total).toBe(0)
    expect(reading(t).p).toBeCloseTo(.75,14)
    expect(t.state?.[2]).toBeCloseTo(.5,14)
    expect(single.tally.outcomes).toEqual([many.tally.outcomes[0]])
    expect(many.tally.total).toBe(100)
    expect(many.tally.down+many.tally.up).toBe(100)
    expect(sequence(JSON.parse(JSON.stringify(c))).tally).toEqual(many.tally)
    expect(sequence({...c!,at:b!.at}).tally).toEqual(single.tally)
  })
  it('rotates on a specified axis and displays the effect of swapping components',()=>{
    const s=initial('自旋初态 +z，先绕 y 轴转90°，再绕 z 轴转90°，沿 x 测量')
    const swapped=initial('交换旋转顺序',s)
    expect(reading(sequence(s)).p).toBe(.5)
    expect(reading(sequence(swapped)).p).toBe(1)
    expect(reading(sequence(initial('改为沿 y 轴测量',s))).p).toBe(1)
    expect(conflict(query('交换旋转顺序',s),s)).toMatch(/顺序/)
    expect(conflict(query('交换旋转顺序',s),swapped)).toBeUndefined()
    const axis=normalize([1,2,-3]),v:V=[.2,.7,-.4],r=rotate(v,axis,-274)
    expect(length(r)).toBeCloseTo(length(v),14)
    expect(dot(r,axis)).toBeCloseTo(dot(v,axis),14)
    expect(chance(rotate(Z,Y,179.99999))).toBeGreaterThan(0)
  })
  it('evolves with Hz or rad/s and samples the actual intermediate state',()=>{
    const a=sequence(initial('初态 +x，绕 z 轴以频率 2 MHz 演化 0.125 μs，测 y'))
    expect(reading(a).p).toBe(1)
    expect(sequence(initial('初态 +x，先测y再z')).ops.map(o=>o.p.axis)).toEqual(['y','z'])
    const b=scene([{kind:'spin',id:'q',axis:'x'},{kind:'evolve',id:'u',axis:'z',omega:Math.PI,time:1,steps:10}])
    expect(sequence({...b,at:5}).state).toEqual([0,1,0])
    expect(sequence(b).state).toEqual([-1,0,0])
  })
  it('keeps projected samples correlated and distinguishes rejected trials',()=>{
    const first=plan('自旋1/2 初态为+z，先测x再测x，重复100次，种子45').at(-1)!
    for(let i=1;i<20;i++){
      const {lastPath}=sequence({...first,at:2+i}).tally
      expect(lastPath[0]).toBe(lastPath[1])
    }
    const a=plan('初态 -x，先测量 z，只保留正支，再测 x，重复 100 次').at(-1)!
    const t=sequence(a)
    expect(reading(t)).toMatchObject({reach:.5,p:.5})
    expect(t.tally.lost).toBeGreaterThan(0)
    expect(t.tally.up+t.tally.down+t.tally.lost).toBe(100)
    const impossible=sequence(initial('初态 +z，沿z测量只留负支，再沿x测量'))
    expect(reading(impossible).p).toBeNull()
    expect(impossible.survival).toBe(0)
  })
  it('preserves purity on rotations, and reduces transverse coherence only on dephasing',()=>{
    const s=scene([{id:'i',kind:'spin',axis:[1,0,1],length:.8},{id:'d',kind:'dephase',axis:'z',visibility:.25}])
    expect(sequence(s).state?.[0]).toBeCloseTo(.2/Math.sqrt(2),14)
    expect(sequence(s).state?.[2]).toBeCloseTo(.8/Math.sqrt(2),14)
    const changed=initial('再沿z轴测量',s)
    expect(conflict(query('再沿z轴测量',s),changed)).toBeUndefined()
  })
})

describe('composable two-path interferometers',()=>{
  it('uses a consistent reflection phase, including the inverse and which-path readout',()=>{
    const s=initial('马赫-曾德尔干涉仪，两块 50:50 分束器，B 臂相移 π/3')
    const t=sequence(s)
    expect(reading(t).p).toBeCloseTo(.25,14)
    for(const [angle,p] of [[0,0],[90,.5],[180,1],[360,0]] as const)expect(fringe(t,'P',angle)).toBeCloseTo(p,14)
    expect(reading(sequence(preview(s,{set:[{id:'BS2',inverse:true}]}))).p).toBeCloseTo(.75,14)
    const measure=initial('插入路径探测器',s)
    expect(fringe(sequence(measure),'P',30)).toBe(.5)
    expect(fringe(sequence(measure),'P',270)).toBe(.5)
    expect(engine.study(measure,true).caption).toMatch(/相干性已消失/)
    expect(reading(sequence(initial('移除路径探测器',measure))).p).toBeCloseTo(.25,14)
  })
  it('separates incoherent weights and interference for unequal splitters',()=>{
    const s=initial('单光子干涉，R1=0.2 R2=0.8 相位差180°')
    const t=sequence(s),c=recombine(t.steps.at(-2)!)!
    expect(c.withoutPhase).toBeCloseTo(.32,14)
    expect(c.crossTerm).toBeCloseTo(.32,14)
    expect(c.prob).toBeCloseTo(reading(t).p!,14)
    expect(sequence(initial('改变第二块分束器反射率为30%',s)).ops[2]!.p.reflectance).toBe(.3)
    expect(sequence(initial('R2=0.7',s)).ops[2]!.p.reflectance).toBe(.7)
    expect(reading(sequence(initial('Mach-Zehnder interferometer, 50:50, phase π'))).p).toBe(1)
    expect(engine.plan(query('MZI R1=0.2, R2=0.6 概率多少'))?.why).toMatch(/相位/)
  })
  it('flags physically invalid data, malformed programs and extra unknowns',()=>{
    const spin:Part={id:'q',kind:'spin',axis:'z'}
    for(const parts of [
      [{id:'bath',kind:'bath',unit:'K',temperature:-1},{kind:'level',id:'a',energy:1}],
      [{id:'bath',kind:'bath',unit:'K',temperature:2},{kind:'level',id:'a',energy:1,g:1.5}],
      [spin,{kind:'rotate',id:'r',axis:[0,0,0],angle:90}],
      [spin,{kind:'rotate',id:'r',axis:'z',angle:45},{kind:'order',id:'o',ids:['r','r']}],
      [spin,{kind:'trials',id:'t',count:3}],
      [spin,{kind:'measure',id:'m',axis:'z',resistance:1}],
      [{id:'q',kind:'path',port:'B'},{id:'s',kind:'splitter',reflectance:1.1}],
    ])expect(engine.check(scene(parts))).not.toEqual([])
    expect(engine.score(query('不要画图，解释正则系综'))).toBe(0)
    expect(engine.score(query('程序里的自旋锁'))).toBe(0)
    expect(engine.score(query('温度采样，softmax 的 T=0.35'))).toBe(0)
  })
})

it('开始已测得符号与中途不保留结果是两件事',()=>{
  const s=initial('自旋 1/2，第一次测得 y 方向为负，接着测 z 不看结果，再测 y 得正的概率？')
  expect(s.parts.map(({axis,keep})=>[axis,keep])).toEqual([['-y',undefined],['z',undefined],['y',undefined]])
  const pair=initial('自旋 1/2，先测到 x 方向是正的，接着测 x。')
  expect(pair.parts.map(p=>p.axis)).toEqual(['x','x'])
  expect(()=>initial('自旋 1/2，测得 y 方向为正的概率是多少？')).toThrow()
})
