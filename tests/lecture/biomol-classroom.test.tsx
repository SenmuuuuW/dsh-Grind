// @vitest-environment jsdom
import {renderToStaticMarkup} from 'react-dom/server'
import {renderToString} from 'katex'
import {it,expect} from 'vitest'
import {Position} from '../../src/client/lecture/experiment/position.js'
import {Hand} from '../../src/client/lecture/physics/drag.js'
import {views} from '../../src/client/lecture/labs/biomol.js'
import {models} from '../../src/model/lecture/labs/biomol.js'
import {checkSteps} from '../../src/model/lecture/check.js'
import {TeachArgsSchema} from '../../src/model/lecture/schema.js'
import {checkPrediction,comparePosition} from '../../src/model/lecture/physics/prediction.js'
import {checkModel,experimentFacts,modelOf,settings,stopTime,tuned} from '../../src/model/lecture/physics/registry.js'
import type {PhysicsAction} from '../../src/model/lecture/types.js'
import {lesson} from '../../tools/lessons/labs/cases.js'
import {examples} from '../../tools/lessons/labs/biomol.js'

it('生物化学课堂每一个模型都提供图和双语原题',()=>{
  expect(Object.keys(views).sort()).toEqual(Object.keys(models).sort())
  expect(Object.keys(examples).sort()).toEqual(Object.keys(models).sort())
})
for(const [name,m] of Object.entries(models)){
  const {spec,study}=m,Scene=views[name as keyof typeof views]
  it(name+' 从正式课程检查动作、题面、条件、停点、猜测与聚焦读数',()=>{
    for(const line of [spec.title,spec.en]){
      expect(m.cue.test(line),line).toBe(true)
    }
    // 公共路由按主分支的学科分组装载，标题匹配另由 labs.test.ts 对正式注册表核验。
    expect(modelOf(name)).toBe(spec)
    for(const formula of study.tex)expect(renderToString(formula,{throwOnError:true})).toContain('katex')
    for(const zh of [true,false]){
      const s=lesson(name,zh)
      const {steps}=TeachArgsSchema.parse({kind:s.kind,title:s.title,steps:s.steps})
      expect(steps.length).toBeLessThanOrEqual(9)
      expect(checkSteps({steps,kind:'lesson',onBoard:new Map(),checkTex:tex=>{
        try {renderToString(tex,{throwOnError:true});return null}catch(e){return String(e)}
      }})).toEqual([])
      const [given,...moves]=steps.map(step=>step.do)
      expect(given?.type).toBe('write')
      let act=moves[0] as PhysicsAction
      expect(act.guess).toBeTruthy()
      expect(checkPrediction(act)).toBeNull()
      expect(new Set(act.params?.map(p=>p.key))).toEqual(new Set(spec.controls.map(c=>c.key)))
      for(const move of moves){
        if(move?.type==='tune')act=tuned(act,move)
        expect(checkModel(act)).toEqual([])
        const p=settings(spec,act),t=stopTime(act,p,spec),sample=spec.sample(p,t,zh)
        const v=sample.metrics[spec.focuses!.indexOf(act.focus!)]!.value
        expect(typeof v==='number'&&Number.isFinite(v)).toBe(true)
        expect(JSON.stringify(sample)+experimentFacts(act)).not.toMatch(/NaN|Infinity|undefined|null/)
        if(act.guess){
          const f=study.forecast!,result=f.read(p,t),{min,max}=f.scale(p)
          expect(result).toBeCloseTo(Number(v),10)
          expect(comparePosition(act,[result],zh?'zh':'en').close).toBe(true)
          expect(comparePosition(act,[result>(min+max)/2?min:max],zh?'zh':'en').close).toBe(false)
        }
      }
    }
  })
  it(name+' 最小、原题、最大条件下先猜再揭晓，选择刻度、对比时不偷换题设',()=>{
    for(const which of ['min','initial','max'] as const){
      const p=Object.fromEntries(spec.controls.map(c=>[c.key,c[which]])),end=spec.duration(p)
      const pair=study.compare!(p)
      expect(Object.keys(p).filter(k=>p[k]!==pair[k])).toHaveLength(1)
      const stops=m.moments(p,end),target=stops.find(m=>m.key===spec.predictAt)!.t
      expect(stops.every(({t},i)=>t>=0&&t<=end&&(!i||t>stops[i-1]!.t))).toBe(true)
      const f=study.forecast!,axis={...f.scale(p),unit:f.unit},answer=f.read(p,target)
      expect(answer).toBeGreaterThanOrEqual(axis.min)
      expect(answer).toBeLessThanOrEqual(axis.max)
      for(const t of [0,...stops.map(v=>v.t),end]){
        const values=spec.sample(p,t,true).metrics.map(m=>m.value)
        expect(values.every(v=>typeof v==='number'?Number.isFinite(v):!!v?.trim())).toBe(true)
      }
      for(const zh of [true,false]){
        const scene=(phase:'place'|'done'|'try')=>{
          const marker=phase==='try'?null:{phase,axis,timed:false,label:f.label,describe:String,value:axis.start,set:()=>{}}
          const hand=phase==='try'?{zh,p,t:end,duration:end,tick:'',controls:spec.controls,change:()=>{}}:null
          const root=document.createElement('div')
          root.innerHTML=renderToStaticMarkup(<Position.Provider value={marker}><Hand.Provider value={hand}>
            <svg><Scene name={name} p={p} t={phase==='place'?0:target} compact={zh} zh={zh} uid={name} counterpart={phase==='try'?pair:undefined}/></svg>
          </Hand.Provider></Position.Provider>)
          expect(root.innerHTML).not.toMatch(/NaN|Infinity|undefined/)
          return root
        }
        const before=scene('place'),after=scene('done'),trial=scene('try')
        expect(before.querySelector('[data-answer],[data-spot="curve"],[data-spot="point"]')).toBeNull()
        expect(before.querySelector('[data-spot="output"]')?.textContent).toContain('?')
        expect(before.querySelector('[role="slider"]')).toBeTruthy()
        expect(after.querySelector('[data-answer]')).toBeTruthy()
        expect(after.querySelector('[data-spot="output"]')?.textContent).not.toContain('?')
        expect(before.querySelector('[data-mark]')!.getAttribute('transform')).toBe(after.querySelector('[data-mark]')!.getAttribute('transform'))
        expect(trial.querySelector('[data-grab]')).toBeTruthy()
      }
    }
  })
}

it('换侧链时保留首个 CH₂ 的连接位置，接近等值的混合抑制仍能看出方向',()=>{
  const AA=views.aminocharge,Rate=views.enzrate
  for(const zh of [true,false]){
    const root=document.createElement('div')
    for(const amino of [1,2])for(const ph of [0,2.765014,14]){
      root.innerHTML=renderToStaticMarkup(<svg><AA name="aminocharge" p={{amino,ph}} t={6} compact={zh} zh={zh} uid="aa"/></svg>)
      const group=root.querySelector('[data-spot="side"]')
      expect(group?.getAttribute('text-anchor')).toBe('start')
      expect(group?.textContent).toMatch(amino===1?/^CH₂–COO/:/^\(CH₂\)₄–NH/)
      expect(root.querySelector('[data-spot="ph"]')?.textContent).toBe('pH '+ph)
    }
    for(const alpha of [1.9999999,2.0000001]){
      root.innerHTML=renderToStaticMarkup(<svg><Rate name="enzrate" p={{s:2,km:2,vmax:120,alpha,prime:2}}
        t={6} compact={zh} zh={zh} uid="en"/></svg>)
      expect(root.querySelector('[data-spot="mode"]')?.textContent).toContain(alpha>2?'α > α′':'α < α′')
      expect(root.querySelector('[data-spot="alpha"]')?.textContent).toContain(String(alpha))
    }
  }
})

it('缓冲图讲课用近似值，圈选、自己试和对比保留细读数，微量不被抹零',()=>{
  const Buffer=views.bufferpair,p={total:20,pka:7,ratio:1,load:5}
  const draw=(values=p,trying=false,paired=false)=>{
    const root=document.createElement('div')
    root.innerHTML=renderToStaticMarkup(<svg><Buffer name="bufferpair" p={values} t={6} zh compact
      trying={trying} paired={paired} uid="buffer"/></svg>)
    return (key:string)=>root.querySelector('[data-spot="'+key+'"]')!
  }
  const course=draw(),trial=draw(p,true),pair=draw(p,false,true)
  for(const [key,brief] of Object.entries({ha:'HA ≈ 5.00 mM',base:'A⁻ ≈ 15.00 mM',
    output:'pH ≈ 7.48',change:'ΔpH ≈ +0.48',beta:'β ≈ 8.64 mM/pH'})){
    expect(course(key).textContent).toBe(brief)
    expect(course(key).getAttribute('data-name')).toBe(trial(key).textContent)
    expect(pair(key).textContent).toBe(trial(key).textContent)
  }
  expect(trial('output').textContent).toBe('pH = 7.47709')
  expect(course('point').getAttribute('data-name')).toBe('pH = 7.47709')
  expect(trial('ha').textContent).toContain('5.00027')
  expect(draw({...p,load:0})('output').textContent).toBe('pH = 7')
  expect(draw({...p,load:-5})('change').textContent).toBe('ΔpH ≈ −0.48')
  for(const load of [1e-15,-1e-15]){
    expect(draw({...p,load})('change').textContent).toContain(load<0?'−8.69e-17':'+8.69e-17')
  }
  const tail=draw({...p,total:1,pka:3,load:40})
  expect(tail('ha').textContent).toContain('2.6e-10')
  expect(tail('beta').textContent).toContain('5.98e-10')
})
