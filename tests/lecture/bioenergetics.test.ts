import { describe, expect, it } from 'vitest'
import { renderToString } from 'katex'
import { checkTex } from '../../src/host/lecture/tools.js'
import { checkSteps } from '../../src/model/lecture/check.js'
import { checkNumbers } from '../../src/model/lecture/check-numbers.js'
import { wrongWork } from '../../src/model/lecture/worked.js'
import { checkModel, experimentFacts, modelOf, settings, stopTime, tuned } from '../../src/model/lecture/physics/registry.js'
import { comparePosition, predictionFits } from '../../src/model/lecture/physics/prediction.js'
import { rulerFor } from '../../src/model/lecture/physics/controls.js'
import { models } from '../../src/model/lecture/labs/bioenergetics.js'
import { coupling, glycolysisAt, signed } from '../../src/model/lecture/labs/bioenergetics-transfer.js'
import { cycleAt } from '../../src/model/lecture/labs/bioenergetics-cycle.js'
import { chainAt, COMPLETE, WATER } from '../../src/model/lecture/labs/bioenergetics-chain.js'
import { rotorAt } from '../../src/model/lecture/labs/bioenergetics-rotor.js'
import { TeachArgsSchema } from '../../src/model/lecture/schema.js'
import type { PhysicsAction } from '../../src/model/lecture/types.js'
import { lesson } from '../../tools/lessons/labs/cases.js'
import { examples } from '../../tools/lessons/labs/bioenergetics.js'

const action = (model:string, values:Record<string,number>):PhysicsAction=>({
  type:'physics', id:'main', model, params:Object.entries(values).map(([key,value])=>({key,value})),
})

describe('生物化学 · 每道原题穿过讲稿校验、预测、读数和单条件对照',()=>{
  it.each(Object.keys(models))('%s 中英文题图与改条件后的实际时刻',name=>{
    const { spec, study, cue, moments } = models[name]!
    expect(modelOf(name)).toBe(spec)
    expect(cue.test(spec.title)).toBe(true)
    expect(cue.test(spec.en)).toBe(true)
    expect(study.source).toBeTruthy()
    for (const formula of study.tex) expect(renderToString(formula,{throwOnError:true})).toContain('katex')
    for (const zh of [true,false]){
      const seg=lesson(name,zh,examples)
      const { steps } = TeachArgsSchema.parse({kind:'lesson',title:seg.title,steps:seg.steps})
      expect(checkSteps({kind:'lesson',steps,onBoard:new Map(),checkTex})).toEqual([])
      expect(checkNumbers([],steps)).toEqual([])
      expect(wrongWork(steps)).toEqual([])
      let a:PhysicsAction|undefined
      let asked=0,changed=0
      for (const {do:d,say} of steps){
        if(d?.type==='physics') a=d
        else if(d?.type==='tune'){ if (d.params?.length) changed++; a=tuned(a!,d) }
        else continue
        expect(checkModel(a),say).toEqual([])
        const p=settings(spec,a), t=stopTime(a,p,spec)
        expect(experimentFacts(a)).not.toMatch(/NaN|Infinity|undefined/)
        expect(spec.sample(p,t,zh).metrics[spec.focuses!.indexOf(a.focus!)]?.value,say).not.toBe('—')
        if(a.guess){
          asked++
          const v=study.forecast!.read(p,t)
          expect(predictionFits(a,[v])).toBe(true)
          expect(comparePosition(a,[v],zh?'zh':'en').close).toBe(true)
          const {min,max}=study.forecast!.scale(p)
          const miss= v<(min+max)/2?max:min
          expect(comparePosition(a,[miss],zh?'zh':'en').text).toContain(study.forecast!.explain(p,t,zh))
        }
      }
      expect(asked).toBe(1)
      expect(changed).toBeGreaterThan(0)
    }
    for (const mode of ['min','max','initial'] as const){
      const p=Object.fromEntries(spec.controls.map(c=>[c.key,c[mode]])),end=spec.duration(p)
      const other=study.compare!(p)
      expect(spec.controls.filter(c=>other[c.key]!==p[c.key])).toHaveLength(1)
      expect(checkModel(action(name,other))).toEqual([])
      const qs=study.forecast!,axis=qs.scale(p), checkpoints=moments(p,end)
      const when=checkpoints.find(m=>m.key===spec.predictAt)!.t
      expect(qs.read(p,when)).toBeGreaterThanOrEqual(axis.min)
      expect(qs.read(p,when)).toBeLessThanOrEqual(axis.max)
      for(const t of [0,end/2,...checkpoints.map(m=>m.t),end]){
        expect(t).toBeGreaterThanOrEqual(0)
        expect(t).toBeLessThanOrEqual(end)
        const s=spec.sample(p,t,true)
        expect(s.metrics).toHaveLength(spec.focuses!.length)
        expect(s.metrics.every(m=>typeof m.value==='string'?!!m.value.trim():Number.isFinite(m.value))).toBe(true)
        expect(s).toEqual(spec.sample(p,t,true))
      }
    }
  })
})
describe('ATP 偶联',()=>{
  const p={cost:13.8,hydrolysis:-30.5,linked:1}
  it('同一葡萄糖例，分开不替目标反应扣掉水解，人为改值后不冒充葡萄糖的标准态',()=>{
    expect(coupling(p,6)).toMatchObject({net:-16.7,slope:-1,glucose:true})
    expect(coupling({...p,linked:0},6)).toMatchObject({net:13.8,slope:1})
    expect(coupling({...p,cost:30.5},6)).toMatchObject({net:0,slope:0,glucose:false})
    expect(coupling({...p,cost:30.501},6).slope).toBe(1)
    expect(signed(coupling({...p,cost:30.499999},6).net)).not.toBe('0')
    expect(models.atpcoupling!.spec.sample(p,4,true).metrics[0]!.value).toBe('—')
  })
  it('非整格保留原数，收支相抵处能停，水解符号错误不改成相反数',()=>{
    const a=action('atpcoupling',{...p,cost:13.8291})
    const spec=modelOf(a.model)!
    expect(settings(spec,a).cost).toBe(13.8291)
    expect(rulerFor(spec.controls[0]!,13.8291,p).notch).toBe(30.5)
    expect(checkModel(action('atpcoupling',{...p,hydrolysis:30.5}))).not.toEqual([])
  })
})
describe('糖酵解',()=>{
  it.each([1,2,3])('%i 个葡萄糖，六个碳、两个早期磷酸与两个新加入的磷酸都能复核',glucose=>{
    const one=[[0,0,0,0,0,0],[1,0,-1,0,0,1],[2,0,-2,0,0,2],[2,0,-2,0,0,2],
      [2,0,-2,2,0,4],[2,2,0,2,0,2],[2,4,2,2,2,0]]
    for(const [t,expected] of one.entries()){
      const a=glycolysisAt({glucose},t)
      expect([a.used,a.made,a.net,a.nadh,a.pyruvate,a.phosphate]).toEqual(expected.map(n=>n*glucose))
      expect(a.branches*(t<3?6:3)).toBe(6*glucose)
      expect(a.carbons).toBe(6*glucose)
      if(t>0)expect(glycolysisAt({glucose},t-1e-7).stage).toBe(t-1)
    }
  })
  it.each([0,.5,1.3,4])('不能把 %s 个分子取整或截到支持范围内',glucose=>{
    expect(checkModel(action('glycolysis',{glucose}))).not.toEqual([])
  })
})

describe('三羧酸循环只追第一圈',()=>{
  it.each([0,1])('起点 %i，入口与环内分记，不把乙酰基当成入环前的碳',entry=>{
    const p={entry}
    const states=[[6,0,0,0,0],[6,0,0,0,0],[6,0,0,0,0],[5,1,1,0,0],
      [4,2,2,0,0],[4,2,2,1,0],[4,2,2,1,1],[4,2,3,1,1]]
    for(const [t,[carbons,co2,nadh,gtp,fad]] of states.entries()){
      const a=cycleAt(p,t)
      const link=entry&&t>0?1:0
      expect(a.inPath+a.co2).toBe(6+entry)
      expect(a.fromLink).toBe(link)
      expect(a.fromCycle).toBe(co2)
      expect([a.inPath,a.co2,a.nadh,a.gtp,a.fad]).toEqual([carbons!+entry-link,co2!+link,nadh!+link,gtp,fad])
      if(t)expect(cycleAt(p,t-1e-6).stage).toBe(t-1)
    }
  })
  it('糖酵解的两个丙酮酸各走一次，各自带一个连接步骤',()=>{
    const pair=glycolysisAt({glucose:1},6)
    const turn=cycleAt({entry:1},7)
    expect(turn.co2*pair.pyruvate).toBe(pair.carbons)
    expect(turn.nadh*pair.pyruvate).toBe(8)
    expect(turn.fad*pair.pyruvate).toBe(2)
    expect(turn.gtp*pair.pyruvate).toBe(2)
    expect(checkModel(action('citriccycle',{entry:.5}))).not.toEqual([])
  })
})

describe('一对电子的线粒体内膜收支',()=>{
  it.each([0,1])('电子入口 %i，Q 循环并入 III，形成水的基质质子不加进外移数',donor=>{
    const p={donor,back:4}
    const first=donor===0?4:0
    expect(chainAt(p,0)).toMatchObject({out:0,back:0,water:0,angle:0})
    expect(chainAt(p,1.5)).toMatchObject({first,out:first,third:0,fourth:0})
    expect(chainAt(p,2.25)).toMatchObject({out:first})
    expect(chainAt(p,3.5)).toMatchObject({out:first+4,third:4,fourth:0})
    expect(chainAt(p,5)).toMatchObject({out:first+5,fourth:1,water:0,chemical:0})
    expect(chainAt(p,WATER)).toMatchObject({out:first+6,third:4,fourth:2,chemical:2,water:1,back:0})
    expect(chainAt(p,COMPLETE)).toMatchObject({out:first+6,outside:first+2,back:4,angle:180})
    expect(models.respchain!.study.forecast!.read(p,WATER)).toBe(first+6)
  })
  it.each([0,1])('入口 %i，经合酶回流 0 至 6 个 H⁺，保持电子链的总外移量',donor=>{
    for(let back=0;back<=6;back++){
      const p={donor,back}
      let last=0
      for(let k=0;k<=85;k++){
        const a=chainAt(p,k/10)
        expect(a.out-a.back).toBe(a.outside)
        expect(a.outside).toBeGreaterThanOrEqual(0)
        expect(a.out).toBe(a.first+a.third+a.fourth)
        expect(a.angle).toBeGreaterThanOrEqual(last)
        expect(a.angle).toBeLessThanOrEqual(45*back)
        last=a.angle
      }
      expect(chainAt(p,COMPLETE)).toMatchObject({back,angle:45*back,out:donor?6:10})
    }
  })
  it('按标明的转运阶段转动轴，沿膜面平移不转轴',()=>{
    const p={donor:0,back:1}
    expect(chainAt(p,WATER+.5)).toMatchObject({back:0,angle:0})
    expect(chainAt(p,WATER+1.41).angle).toBeCloseTo(22.5,8)
    expect(chainAt(p,WATER+2.4)).toMatchObject({back:1,angle:45})
  })
  it.each([-.1,.2,6.1,7])('不接受回流 %s 个质子',back=>{
    expect(checkModel(action('respchain',{donor:1,back}))).not.toEqual([])
  })
})

describe('同一根轴上的 c 环和三个催化位点',()=>{
  it.each([0,1])('型号 %i，锁定 β₁ 观察开放、松弛、紧密、重新开放',ring=>{
    const p={ring,turns:3}
    const n=ring?10:8
    for(let i=0;i<=9;i++){
      const a=rotorAt(p,2*i)
      expect([a.site(0),a.site(1),a.site(2)].sort()).toEqual(['L','O','T'])
      expect(a.site(0)).toBe(['O','L','T'][i%3])
      expect(a.site(a.open)).toBe('O')
      expect(a).toMatchObject({n,atp:i,angle:120*i,whole:Math.floor(i/3),protons:n*Math.floor(i/3)})
      if(i>0){
        const prev=rotorAt(p,2*i-1e-6)
        expect(prev.atp).toBe(i-1)
        expect(prev.site(a.open)).toBe('T')
        expect(prev.protons).toBe(n*Math.floor((i-1)/3))
      }
    }
  })
  it.each([1,2,3])('%i 整圈，换大环只改变 H⁺ 数，两种情况下 ATP 的计数都落在唯一终点',turns=>{
    const m=models.atprotor!
    for(const ring of [0,1]){
      const p={turns,ring}
      const end=m.spec.duration(p)
      const list=m.moments(p,end)
      expect(new Set(list.map(m=>m.t)).size).toBe(list.length)
      expect(list.at(-1)).toMatchObject({key:'finish',t:end})
      expect(m.study.forecast!.read(p,end)).toBe(turns*3)
      expect(rotorAt(p,end)).toMatchObject({atp:3*turns,protons:(ring?10:8)*turns,angle:360*turns})
    }
  })
  it('同一个 c₈ 环，前课回流四个的转角与半圈对得上，不推算半圈的 ATP 产量',()=>{
    const a=chainAt({donor:0,back:4},COMPLETE)
    expect(a.angle).toBe(rotorAt({ring:0,turns:1},3).angle)
  })
  it.each([[0,0],[1.5,2],[0,1.1],[1,4]])('拒绝范围外或非整数的环型号及圈数 %s, %s',(ring,turns)=>{
    expect(checkModel(action('atprotor',{ring,turns}))).not.toEqual([])
  })
})

describe('正负自由能接近抵消时，标注和算式保留题设差异',()=>{
  it.each([[30.499999,-30.5,-.000001],[30.500001,-30.5,.000001],
    [30.499999999999996,-30.5,-4e-15],[.3,-.2,.1],[.000000034,-.000000035,-1e-9]])(
      '%s 与 %s',(cost,hydrolysis,expected)=>{
        const p={cost,hydrolysis,linked:1}
        const a=coupling(p,6)
        expect(a.net).toBe(expected)
        expect(a.slope).toBe(Math.sign(expected))
        const visible=[a.cost,a.hydrolysis,a.net].map(raw=>Number(signed(raw).replace('−','-')))
        expect(visible).toEqual([cost,hydrolysis,expected])
        const note=models.atpcoupling!.study.forecast!.explain(p,6,true)
        expect(note).toContain(signed(cost)+' + ('+signed(hydrolysis)+') = '+signed(expected))
      })
})
