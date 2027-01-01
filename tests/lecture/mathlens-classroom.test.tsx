// @vitest-environment jsdom
import {renderToStaticMarkup} from 'react-dom/server'
import {renderToString} from 'katex'
import {expect,it} from 'vitest'
import {Position} from '../../src/client/lecture/experiment/position.js'
import {Hand} from '../../src/client/lecture/physics/drag.js'
import {views} from '../../src/client/lecture/labs/mathlens.js'
import {models} from '../../src/model/lecture/labs/mathlens.js'
import {examples} from '../../tools/lessons/labs/mathlens.js'

const visibleAfter={
  polarcell:'triangle',rankfiber:'image-point',jointslice:'density',hessiancut:'profile',zerocov:'share-0',
}
it('五课的模型、课堂、双语试讲和揭晓位置一一对应',()=>{
  for(const group of [views,examples,visibleAfter]){
    expect(Object.keys(group).sort()).toEqual(Object.keys(models).sort())
  }
})
it('反例与独立的泛称不会误调零协方差，秩与 Hessian 各留在主题内',()=>{
  expect(models.zerocov.cue.test('请举一个线性独立的反例')).toBe(false)
  expect(models.zerocov.cue.test('独立事件的反例')).toBe(false)
  expect(models.zerocov.cue.test('零协方差是否推出独立')).toBe(true)
  expect(models.zerocov.cue.test('Uncorrelated but dependent random variables')).toBe(true)
  expect(models.rankfiber.cue.test('秩和零空间维数有什么关系')).toBe(true)
  expect(models.hessiancut.cue.test('鞍点与二阶偏导判别')).toBe(true)
})
for(const name of Object.keys(models) as (keyof typeof models)[]){
  const lab=models[name],{spec,study}=lab,Scene=views[name],lesson=examples[name]!
  const f=study.forecast!
  it(`${name} 题设、预测点与讲解焦点一致`,()=>{
    expect([spec.en,spec.title].every(t=>lab.cue.test(t))).toBe(true)
    expect(study.source).toContain('MIT')
    for(const line of study.tex)expect(renderToString(line,{throwOnError:true})).toContain('katex')
    expect(lesson.lecture.length).toBeLessThanOrEqual(8)
    expect(lesson.lecture[0]![2]).toBe(spec.predictAt)
    expect(lesson.lecture[0]![3]).toBe(spec.focuses![0])
    for(const zh of [true,false]){
      expect((zh?study.why:study.whyEn).length).toBeLessThanOrEqual(60)
      expect(lesson.ask![zh?0:1].length).toBeLessThanOrEqual(90)
      const p={...Object.fromEntries(spec.controls.map(c=>[c.key,c.initial])),...lesson.p}
      for(const [cn,en,at,focus,update] of lesson.lecture){
        expect(cn&&en).toBeTruthy()
        expect(Object.keys(update??{}).length).toBeLessThanOrEqual(1)
        Object.assign(p,update)
        for(const ctl of spec.controls){
          expect(p[ctl.key]).toBeGreaterThanOrEqual(ctl.min)
          expect(p[ctl.key]).toBeLessThanOrEqual(ctl.max)
        }
        const t=lab.moments(p,spec.duration(p)).find(m=>m.key===at)!.t
        const frame=spec.sample(p,t,zh),i=spec.focuses!.indexOf(focus!)
        expect(i).toBeGreaterThanOrEqual(0)
        expect(frame.metrics[i]!.value).not.toBe('—')
        expect(JSON.stringify(frame)+lab.given!(p,zh)+lab.feedback!(p,t,zh)).not.toMatch(/NaN|Infinity|null|undefined/)
      }
    }
  })
  it(`${name} 极值和默认题都能先猜后揭、单条件对比，交互可用`,()=>{
    for(const mode of ['initial','min','max'] as const){
      const p=Object.fromEntries(spec.controls.map(c=>[c.key,c[mode]])),end=spec.duration(p)
      const pair=study.compare!(p),t=lab.moments(p,end).find(m=>m.key===spec.predictAt)!.t
      expect(Object.keys(p).filter(k=>p[k]!==pair[k])).toHaveLength(1)
      const axis={...f.scale(p),unit:f.unit},answer=f.read(p,t)
      expect(answer).toBeGreaterThanOrEqual(axis.min)
      expect(answer).toBeLessThanOrEqual(axis.max)
      expect(answer).toBe(spec.sample(p,t,true).metrics[0]!.value)
      for(const zh of [true,false]){
        const render=(phase:'place'|'done'|'play')=>{
          const play=phase==='play',time=play?end*.41:t
          const mark=play?null:{phase:phase as 'place'|'done',axis,timed:false,label:zh?f.label:f.en,describe:String,
            value:axis.start,set:phase==='place'?()=>{}:undefined}
          const hand=play?{zh,p,t:time,duration:end,tick:'',controls:spec.controls,change:()=>{}}:null
          const html=renderToStaticMarkup(<Position.Provider value={mark}><Hand.Provider value={hand}>
            <svg><Scene name={name} uid={name} p={p} t={time} zh={zh} compact={zh} counterpart={play?pair:undefined}/></svg>
          </Hand.Provider></Position.Provider>)
          expect(html).not.toMatch(/NaN|Infinity|undefined|(?:width|height| r)="-/)
          const node=document.createElement('div')
          node.innerHTML=html
          return node
        }
        const before=render('place'),after=render('done'),playing=render('play')
        const output=`[data-spot="${visibleAfter[name]}"]`
        expect(before.querySelector(output)).toBeNull()
        expect(before.querySelector('[data-answer],[data-grab],[data-choose]')).toBeNull()
        expect(before.querySelector('[role="slider"]')).toBeTruthy()
        expect(after.querySelector(output)).toBeTruthy()
        expect(after.querySelector('[data-answer]')).toBeTruthy()
        expect(playing.querySelectorAll('[data-grab],[data-choose]').length).toBeGreaterThanOrEqual(2)
        expect(playing.querySelector('[data-answer],[data-mark]')).toBeNull()
      }
    }
  })
}
