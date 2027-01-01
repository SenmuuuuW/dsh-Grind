// @vitest-environment jsdom
import {renderToStaticMarkup} from 'react-dom/server'
import {renderToString} from 'katex'
import {describe,expect,it} from 'vitest'
import {Position} from '../../src/client/lecture/experiment/position.js'
import {views} from '../../src/client/lecture/labs/dynamicsys.js'
import {models} from '../../src/model/lecture/labs/dynamicsys.js'
import {lesson} from '../../tools/lessons/labs/cases.js'
import {TeachArgsSchema} from '../../src/model/lecture/schema.js'
import {checkSteps} from '../../src/model/lecture/check.js'
import {checkModel,experimentFacts,settings,stopTime,tuned} from '../../src/model/lecture/physics/registry.js'
import {checkPrediction,comparePosition} from '../../src/model/lecture/physics/prediction.js'
import type {PhysicsAction} from '../../src/model/lecture/types.js'

for(const [name,m] of Object.entries(models))describe('dynamicsys · '+name,()=>{
  const {spec,study}=m,Scene=views[name]!,q=study.forecast!
  it('先交代条件，再逐句对上停点、焦点和读数',()=>{
    expect(m.cue.test(spec.title)&&m.cue.test(spec.en)).toBe(true)
    for(const math of study.tex)expect(renderToString(math,{throwOnError:true})).toContain('katex')
    for(const zh of [true,false]){
      const s=lesson(name,zh)
      const {steps}=TeachArgsSchema.parse({title:s.title,steps:s.steps,kind:'lesson'})
      expect(steps.length).toBeLessThanOrEqual(9)
      expect(checkSteps({steps,kind:'lesson',onBoard:new Map(),checkTex:()=>null})).toEqual([])
      expect(steps[0]!.do?.type).toBe('write')
      let action:PhysicsAction|undefined
      for(const step of steps){
        const move=step.do
        if(move?.type==='physics')action=move
        else if(move?.type==='tune')action=tuned(action!,move)
        else continue
        expect(checkModel(action)).toEqual([])
        expect(experimentFacts(action)).not.toMatch(/Infinity|NaN|undefined/)
        const p=settings(spec,action),t=stopTime(action,p,spec)
        const field=spec.sample(p,t,zh).metrics[spec.focuses!.indexOf(action.focus!)]!
        expect(field.value).not.toBe('—')
        if(move?.type==='physics'){
          expect(action.guess).toBeTruthy()
          expect(checkPrediction(action)).toBeNull()
          expect(q.read(p,t)).toBe(field.value)
          expect(comparePosition(action,[q.read(p,t)],zh?'zh':'en').close).toBe(true)
        }
      }
    }
  })
  it('题图、圈问和预测标记在窄深与宽浅的布局里不提前给答案',()=>{
    for(const kind of ['min','initial','max'] as const){
      const p=Object.fromEntries(spec.controls.map(c=>[c.key,c[kind]]))
      const pair=study.compare!(p),end=spec.duration(p),scale=q.scale(p)
      const stops=m.moments(p,end),at=stops.find(s=>s.key===spec.predictAt)!.t
      expect(Object.keys(p).filter(k=>p[k]!==pair[k])).toHaveLength(1)
      expect(stops.every(({t},i,arr)=>t>=0&&t<=end&&(!i||t>arr[i-1]!.t))).toBe(true)
      const answer=q.read(p,at)
      expect(answer).toBeGreaterThanOrEqual(scale.min)
      expect(answer).toBeLessThanOrEqual(scale.max)
      for(const zh of [true,false]){
        const scene=(phase:'choose'|'place'|'done')=>{
          const root=document.createElement('div')
          const mark={phase,axis:{...scale,unit:q.unit},value:phase==='choose'?undefined:scale.start,describe:String,label:q.label,timed:false}
          root.innerHTML=renderToStaticMarkup(<Position.Provider value={mark}><svg>
            <Scene name={name} p={p} t={phase==='done'?at:0} uid="shown" zh={zh} compact={zh}/>
          </svg></Position.Provider>)
          expect(root.innerHTML).not.toMatch(/NaN|Infinity|undefined/)
          return root
        }
        expect(m.given!(p,zh)).not.toMatch(/NaN|Infinity|undefined/)
        const choose=scene('choose'),place=scene('place'),done=scene('done')
        for(const blind of [choose,place]){
          expect(blind.querySelector('[data-answer],[data-result]')).toBeNull()
          const out=blind.querySelector('[data-spot=output]')!
          expect(out.textContent).toContain('?')
          expect(out.getAttribute('data-name')).toContain('?')
        }
        expect(done.querySelector('[data-answer]')).toBeTruthy()
        expect(done.querySelector('[data-result]')).toBeTruthy()
        for(const attr of ['cx','cy'])expect(place.querySelector('[data-mark]')!.getAttribute(attr)).toBe(done.querySelector('[data-mark]')!.getAttribute(attr))
      }
    }
  })
})
