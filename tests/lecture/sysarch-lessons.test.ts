import {it,expect} from 'vitest'
import {models} from '../../src/model/lecture/labs/sysarch.js'
import {TeachArgsSchema} from '../../src/model/lecture/schema.js'
import {checkSteps} from '../../src/model/lecture/check.js'
import {checkNumbers} from '../../src/model/lecture/check-numbers.js'
import {settings,stopTime,tuned,checkModel,experimentFacts} from '../../src/model/lecture/physics/registry.js'
import type {PhysicsAction} from '../../src/model/lecture/types.js'
import {lesson} from '../../tools/lessons/labs/cases.js'
import {examples} from '../../tools/lessons/labs/sysarch.js'

it.each(Object.keys(models))('%s · both complete lessons fit the teaching tool including the setup step',name=>{
  for(const zh of [true,false]){
    const {kind,title,steps}=lesson(name,zh,examples)
    const parsed=TeachArgsSchema.parse({kind,title,steps})
    expect(parsed.steps).toHaveLength(examples[name]!.lecture.length+1)
    expect(checkSteps({kind:'lesson',steps,onBoard:new Map(),checkTex:()=>null})).toEqual([])
    expect(checkNumbers([],steps)).toEqual([])
    const {spec,cue,study}=models[name]!
    expect(cue.test(zh?spec.title:spec.en)).toBe(true)
    expect(cue.test(examples[name]!.setup![zh?0:1]),steps[0]!.say).toBe(true)
    let action:PhysicsAction|undefined
    for(const step of parsed.steps){
      const item=step.do
      if(item?.type==='physics')action=item
      else if(item?.type==='tune')action=tuned(action!,item)
      else continue
      expect(checkModel(action)).toEqual([])
      expect(experimentFacts(action)).not.toMatch(/NaN|Infinity|undefined/)
      const p=settings(spec,action),t=stopTime(action,p,spec)
      const focus=spec.focuses!.indexOf(action.focus!)
      expect(spec.sample(p,t,zh).metrics[focus]!.value,step.say).not.toBe('—')
      if(action.guess){
        const q=study.forecast!,scale=q.scale(p)
        expect(q.read(p,t)).toBeGreaterThanOrEqual(scale.min)
        expect(q.read(p,t)).toBeLessThanOrEqual(scale.max)
      }
    }
  }
})
