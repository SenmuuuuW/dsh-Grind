// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { View } from '../../src/client/lecture/chalk/motion.js'
import { electricParts } from '../../src/model/lecture/chalk/electric-input.js'
import { engine } from '../../src/model/lecture/chalk/motion.js'
import { fieldK, probeAt } from '../../src/model/lecture/chalk/motion-calc.js'
import { inspect, revise } from '../../src/model/lecture/chalk/state.js'
import { whatIf } from '../../src/model/lecture/chalk/prepare.js'
import type { Chalk } from '../../src/model/lecture/chalk/types.js'

const prompt='两颗点电荷在 x 轴上，+3 nC 在原点，−4 nC 在 x=60 cm，x=20 cm 处的电场多大、朝哪？k 取 9×10⁹ N·m²/C²。'
const ask=(text:string)=>({text,id:'line',context:'',zh:true})
function scene(text=prompt):Chalk{
  const parts=electricParts(text)
  if(!parts)throw Error(text)
  return {id:'line',domain:'motion',type:'chalk',parts}
}
const meter=(s:Chalk)=>s.parts.find(p=>p.kind==='probe')!
const read=(s:Chalk)=>probeAt(s,meter(s))
function view(s:Chalk,hidden=false,zh=true){
  const d=document.createElement('div')
  d.innerHTML=renderToStaticMarkup(<View scene={s} hidden={hidden} narrow={zh} zh={zh}/>)
  expect(d.outerHTML).not.toMatch(/NaN|Infinity|undefined/)
  return d
}
function changed(s:Chalk,words:string){
  const a=whatIf(s,words,true)
  if(!a.ok)throw Error(a.why)
  expect(a.state.scene.id).toBe(s.id)
  return a.state.resolved
}

describe('Point sources, common probe, signed field contributions',()=>{
  it('distinguishes a specified k from the vacuum default, converts SI once and sums with signs',()=>{
    const s=scene(),f=read(s)
    expect(s.parts.map(p=>[p.x,p.y,p.q])).toEqual([[0,0,3],[.6,0,-4],[.2,0,undefined]])
    expect(meter(s).k).toBe(9e9)
    expect(f.fields[0]!.x).toBeCloseTo(675,10)
    expect(f.fields[1]!.x).toBeCloseTo(225,10)
    expect(f.E.x).toBeCloseTo(900,10)
    expect(view(s).textContent).toContain('900 N/C · 向右')
    const other=scene(prompt.split('k 取')[0])
    expect(meter(other).k).toBeUndefined()
    expect(read(other).E.x).toBeCloseTo(100*fieldK,9)
    expect(engine.conflict?.(ask(prompt),other)).toBeTruthy()
    expect(engine.conflict?.(ask(prompt.split('k 取')[0]!),s)).toBeTruthy()
    expect(engine.conflict?.(ask(prompt),s)).toBeUndefined()
    for(const k of ['9e9','9 × 10^9','9\\times 10^{9}','9000000000'])
      expect(meter(scene(prompt.replace('9×10⁹',k))).k).toBe(9e9)
  })
  it('keeps the common original axis and exposes only the discussed source, including in aria and facts',()=>{
    const plan=engine.plan(ask(prompt))
    expect(plan?.steps.length).toBe(4)
    let s=scene()
    for(const [i,step] of plan!.steps.entries()){
      const result=step.do.type==='chalk'?inspect(step.do):revise(s,step.do)
      if(!result.ok)throw Error(result.issues.join(' '))
      s=result.scene
      const paper=view(s),all=paper.outerHTML+' '+result.study.facts.join(' ')+' '+result.study.caption
      expect(paper.textContent).toContain('20 cm')
      expect(paper.textContent).toContain('40 cm')
      if(i<3){
        expect(result.study.prediction).toBeUndefined()
        expect(all).not.toMatch(/合场|900 N\/C|E=\(/)
        if(i!==1)expect(all).not.toMatch(/675 N\/C|E₁/)
        if(i!==2)expect(all).not.toMatch(/225 N\/C|E₂/)
      }
      if(i===1)expect(paper.textContent).toContain('675 N/C · 向右')
      if(i===2)expect(paper.textContent).toContain('225 N/C · 向右')
      if(i===3)expect(result.study.prediction?.value).toBeCloseTo(900,10)
      expect(view(s,true).outerHTML).not.toMatch(/向右|向左|合场|E₁|E₂|N\/C/)
    }
  })
  it('matches the origin to its actual role and keeps three different signed coordinates',()=>{
    const s=scene('求原点电场。x 轴上，+2 nC 在 x=−20 厘米，−3 nC 在 x=0.3 m，1 nC 在 x=60 cm，k=9e9。')
    expect(s.parts.map(p=>p.x)).toEqual([-.2,.3,.6,0])
    expect(read(s).E.x).toBeCloseTo(450+300-25,10)
    const alt=scene('The electric field at x=0, −3 nC at x=-25 cm and +1 nC at x=0.5 m. k=9e9')
    expect(read(alt).E.x).toBeCloseTo(-468,10)
    expect(view(alt,false,false).textContent).toContain('468 N/C · left')
    const exact=scene('3 µC 在 (-1,0) m，−3000 nC 在 (100,0) cm。求原点电场，k = 9×10^9。')
    expect(read(exact).E.x).toBeCloseTo(54000,9)
    const zero=scene('点电荷 5 nC 在 x=0.1 m，5 nC 在 x=0.3 m，P 在 x=0.2 m。')
    expect(read(zero).E.x).toBe(0)
    expect(view(zero).textContent).toContain('0 N/C · 无方向')
  })
  it('recalculates on in-place charge, source position, probe, source count and k changes',()=>{
    const s=scene()
    const flip=changed(s,'把第二颗电荷换成 +4 nC')
    expect(read(flip).E.x).toBeCloseTo(450,10)
    const near=changed(flip,'将测点移到 40 cm 处')
    expect(read(near).E.x).toBeCloseTo(168.75-900,10)
    const move=changed(near,'把 Q2 挪到 x=−20 cm')
    expect(read(move).E.x).toBeCloseTo(168.75+100,10)
    const add=changed(move,'再加一颗 −1 nC 在 x=50 cm')
    expect(read(add).E.x).toBeCloseTo(168.75+100+900,10)
    const k=changed(add,'k 改成 8.8e9')
    expect(read(k).E.x).toBeCloseTo(read(add).E.x*8.8/9,10)
    expect(whatIf(s,'把测点移到原点',true).ok).toBe(false)
    expect(s.parts.map(p=>p.x)).toEqual([0,.6,.2])
  })
  it('rejects missing scale, dielectric conditions, singular points and contradictions',()=>{
    for(const s of [prompt.replace('20 cm','20'),prompt.replace('9×10⁹','-1'),prompt+'k=8e9',
      prompt.replace('两颗','三颗'),prompt+'介电常数为 3。',prompt.replace('60 cm','60 km')])
      expect(electricParts(s),s).toBeUndefined()
    expect(inspect(scene(prompt.replace('20 cm','0 cm'))).ok).toBe(false)
    const wrong=scene()
    wrong.parts[0]!.q=-3
    expect(engine.conflict?.(ask(prompt),wrong)).toBeTruthy()
  })
})
