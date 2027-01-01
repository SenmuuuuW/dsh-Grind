// @vitest-environment jsdom
import {renderToStaticMarkup} from 'react-dom/server'
import {renderToString} from 'katex'
import {expect,it} from 'vitest'
import {Position} from '../../src/client/lecture/experiment/position.js'
import {views} from '../../src/client/lecture/labs/bjtguide.js'
import {models} from '../../src/model/lecture/labs/bjtguide.js'
import {lesson} from '../../tools/lessons/labs/cases.js'
import {TeachArgsSchema} from '../../src/model/lecture/schema.js'
import {checkSteps} from '../../src/model/lecture/check.js'
import {checkModel,experimentFacts,settings,stopTime,tuned} from '../../src/model/lecture/physics/registry.js'
import {checkPrediction,comparePosition} from '../../src/model/lecture/physics/prediction.js'
import type {PhysicsAction} from '../../src/model/lecture/types.js'

for(const [name,m] of Object.entries(models)){
  const {spec,study}=m,Scene=views[name]!,q=study.forecast
  it(`${name} 中英文题设、动作、停点和回执逐步核对`,()=>{
    expect(m.cue.test(spec.title)&&m.cue.test(spec.en)).toBe(true)
    expect(study.source).toBeTruthy()
    for(const math of study.tex)expect(renderToString(math,{throwOnError:true})).toContain('katex')
    for(const zh of [true,false]){
      const s=lesson(name,zh)
      const {steps}=TeachArgsSchema.parse({title:s.title,steps:s.steps,kind:'lesson'})
      expect(steps.length).toBeLessThanOrEqual(9)
      expect(checkSteps({steps,kind:'lesson',onBoard:new Map(),checkTex:()=>null})).toEqual([])
      if(q)expect(steps[0]!.do?.type).toBe('write')
      let act:PhysicsAction|undefined
      const route:number[]=[]
      for(const step of steps){
        const move=step.do
        if(move?.type==='physics')act=move
        else if(move?.type==='tune')act=tuned(act!,move)
        else continue
        expect(checkModel(act)).toEqual([])
        expect(experimentFacts(act)).not.toMatch(/Infinity|NaN|undefined/)
        const p=settings(spec,act),t=stopTime(act,p,spec)
        const field=spec.sample(p,t,zh).metrics[spec.focuses!.indexOf(act.focus!)]!
        expect(field.value).not.toBe('—')
        if(!q)route.push(p.mode!)
        if(q&&move?.type==='physics'){
          expect(act.guess).toBeTruthy()
          expect(checkPrediction(act)).toBeNull()
          expect(q.read(p,t)).toBe(field.value)
          expect(comparePosition(act,[q.read(p,t)],zh?'zh':'en').close).toBe(true)
        }
      }
      if(!q)expect(route).toEqual([0,7,6,1,2,2,3,4,5])
    }
  })
  if(q)it(`${name} 先猜遮住结果与圈选说明，公布后读数仍对准原标记`,()=>{
    for(const kind of ['min','initial','max'] as const){
      const p=Object.fromEntries(spec.controls.map(c=>[c.key,c[kind]]))
      const pair=study.compare!(p),end=spec.duration(p),scale=q.scale(p)
      expect(Object.keys(p).filter(k=>p[k]!==pair[k])).toHaveLength(1)
      expect(m.moments(p,end).every(({t},i,arr)=>t>=0&&t<=end&&(!i||t>arr[i-1]!.t))).toBe(true)
      const answer=q.read(p,end)
      expect(answer).toBeGreaterThanOrEqual(scale.min)
      expect(answer).toBeLessThanOrEqual(scale.max)
      for(const zh of [true,false]){
        const scene=(phase:'choose'|'place'|'done')=>{
          const root=document.createElement('div')
          const mark={phase,axis:{...scale,unit:q.unit},value:phase==='choose'?undefined:scale.start,describe:String,label:q.label,timed:false}
          root.innerHTML=renderToStaticMarkup(<Position.Provider value={mark}><svg>
            <Scene name={name} p={p} t={phase==='done'?end:0} uid="shown" zh={zh} compact={zh}/>
          </svg></Position.Provider>)
          expect(root.innerHTML).not.toMatch(/NaN|Infinity|undefined/)
          return root
        }
        expect(m.given!(p,zh)).not.toMatch(/NaN|Infinity|undefined/)
        const choose=scene('choose'),place=scene('place'),done=scene('done')
        for(const blind of [choose,place]){
          expect(blind.querySelector('[data-answer],[data-result],[data-spot=operating],[data-spot=gmValue],[data-spot=rin],[data-spot=flow₁]')).toBeNull()
          const out=blind.querySelector('[data-spot=output]')!
          expect(out.textContent).toContain('?')
          expect(out.getAttribute('data-name')).toContain('?')
        }
        expect(done.querySelector('[data-answer]')).toBeTruthy()
        expect(done.querySelector('[data-spot=operating]')).toBeTruthy()
        expect(done.querySelector('[data-spot=response]')?.getAttribute('data-spot-kind')).toBe('line')
        for(const attr of ['cx','cy'])expect(place.querySelector('[data-mark]')!.getAttribute(attr)).toBe(done.querySelector('[data-mark]')!.getAttribute(attr))
      }
    }
  })
}
