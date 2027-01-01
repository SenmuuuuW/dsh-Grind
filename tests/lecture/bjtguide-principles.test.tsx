// @vitest-environment jsdom
import {renderToStaticMarkup} from 'react-dom/server'
import {expect,it} from 'vitest'
import {BjtGuide} from '../../src/client/lecture/labs/bjtguide-principles.js'
import {bjtguide,guideNames,guideState} from '../../src/model/lecture/labs/bjtguide-principles.js'
import {checkModel,experimentFacts} from '../../src/model/lecture/physics/registry.js'
import type {PhysicsAction} from '../../src/model/lecture/types.js'

function diagram(mode:number,t:number,zh=true){
  const box=document.createElement('div')
  box.innerHTML=renderToStaticMarkup(<svg><BjtGuide name="bjtguide" p={{mode}} t={t} zh={zh} compact={zh} uid="guide"/></svg>)
  expect(box.innerHTML).not.toMatch(/Infinity|undefined|NaN/)
  return box
}
it('bjtguide 只用图种切换，每张可独立上板，示意不假造参数和预测答案',()=>{
  const {spec,study}=bjtguide
  expect(spec.controls.map(c=>c.key)).toEqual(['mode'])
  expect(study.forecast).toBeUndefined()
  expect(guideNames).toHaveLength(14)
  for(const [mode,title] of guideNames.entries()){
    const action:PhysicsAction={type:'physics',model:'bjtguide',id:'ex',params:[{key:'mode',value:mode}],at:'end'}
    expect(checkModel(action)).toEqual([])
    expect(experimentFacts(action)).not.toMatch(/NaN|undefined|Infinity/)
    expect(study.compare!({mode}).mode).not.toBe(mode)
    for(const zh of [true,false]){
      const root=diagram(mode,6,zh)
      expect(root.querySelector('[data-spot=view]')?.textContent).toBe(title[zh?0:1])
      // 「示意」写在图下面那一行，图里不再写一遍
      expect(root.textContent).not.toMatch(/原理示意|qualitative diagram/i)
      expect(study.sketch).toMatch(/示意/)
      expect(root.querySelector('[data-spot=rule]')?.textContent).toBe(spec.sample({mode},6,zh).metrics[2]!.value)
      expect(root.textContent).not.toMatch(/\d\s*(?:[mµ]?A|V|kΩ|Hz|[nm]s)\b/)
    }
  }
  expect(checkModel({type:'physics',model:'bjtguide',id:'ex',params:[{key:'mode',value:.5}]})).not.toEqual([])
})
it('区分单电源、双电源及分压偏置，波形两端对应饱和及截止',()=>{
  const fixed=diagram(0,1.5),dual=diagram(7,1.5),divider=diagram(6,1.5)
  expect(fixed.textContent).not.toContain('VBB')
  expect(fixed.querySelector('[data-spot=lowerR]')).toBeNull()
  expect(dual.textContent).toContain('VBB')
  expect(divider.querySelector('[data-spot=lowerR]')).toBeTruthy()
  expect(divider.querySelector('[data-spot=emitterR]')).toBeTruthy()
  expect(divider.textContent).toContain('I₁ = I₂ + IB')
  for(const [mode,ids] of [[1,['load','curve']],[2,['in','waveOut']],[4,['wave0','wave1']]] as const){
    const root=diagram(mode,3)
    for(const id of ids)expect(root.querySelector(`[data-spot=${id}]`)?.getAttribute('data-spot-kind')).toBe('line')
  }
  expect(guideState({mode:2},1.5,true).effect).toContain('饱和')
  expect(guideState({mode:2},4.5,true).effect).toContain('截止')
  expect(diagram(3,6).querySelector('[data-spot=gm]')?.getAttribute('data-name')).toContain('C → E')
  expect(guideState({mode:5},3,true).effect).toBe('IC₁ = IC₂')
  expect(guideState({mode:5},2.9999999818509804,true).effect).toBe('IC₁ = IC₂')
  expect(guideState({mode:5},3.01,true).phase).toBe('左管分流')
  expect(guideState({mode:2},2,false).phase).toBe('Falling input')
  expect(diagram(2,4.5).querySelector('[data-spot=why]')?.textContent).toContain('负谷')
})
it('共射的线性、单侧与双侧受限分别对应正确的输入极性，不把未触及的另一侧画平',()=>{
  for(const [mode,low,high] of [[8,false,false],[9,false,true],[10,true,false],[2,true,true]] as const){
    const p={mode}
    const peaks=bjtguide.moments(p,6).filter(k=>k.key==='drive'||k.key==='reverse')
    expect(peaks.map(({key,t})=>[key,t])).toEqual([['drive',1.5],['reverse',4.5]])
    for(const zh of [true,false]){
      const root=diagram(mode,1.5,zh)
      const samples=(k:string)=>root.querySelector(`[data-spot=${k}]`)!.getAttribute('points')!.split(' ')
        .map(q=>q.split(',').map(Number) as [number,number])
      const input=samples('in'),out=samples('waveOut'),base=out[0]![1]
      const bottom=out[35]![1],top=out[105]![1]
      expect(bottom).toBeGreaterThan(base)
      expect(top).toBeLessThan(base)
      expect(out.filter(([,v])=>v===bottom).length>1).toBe(low)
      expect(out.filter(([,v])=>v===top).length>1).toBe(high)
      expect(!!root.querySelector('[data-spot=sat]')).toBe(low)
      expect(!!root.querySelector('[data-spot=cut]')).toBe(high)
      expect(root.textContent?.includes('VCC')).toBe(high)
      expect(root.textContent?.includes('VCE,sat')).toBe(low)
      if(mode===8)expect(root.textContent).not.toMatch(/饱和|截止|削顶|saturat|cutoff|clipp/i)
      const amp=Math.max(bottom-base,base-top)
      for(const [i,[x,y]] of out.entries()){
        const [xi,yi]=input[i]!,signal=(input[0]![1]-yi)/(input[0]![1]-input[35]![1])
        expect(x).toBeCloseTo(xi,8)
        // 两端都限幅时，按续画的线性趋势恢复标度。
        const scale=low&&high?amp/.68:amp
        expect((base-y)/scale).toBeCloseTo(Math.max(low?-.68:-1,Math.min(high ? .68 : 1,-signal)),8)
      }
      for(const [t,i,limited] of [[1.5,35,low],[3,70,false],[4.5,105,high]] as const){
        const frame=diagram(mode,t,zh),state=guideState(p,t,zh)
        const cursor=frame.querySelector('[data-spot=waveProbe] circle')!
        expect(Number(cursor.getAttribute('cx'))).toBeCloseTo(out[i]![0],7)
        expect(Number(cursor.getAttribute('cy'))).toBeCloseTo(out[i]![1],7)
        expect(frame.querySelector('[data-spot=effect]')?.textContent).toBe(state.effect)
        expect(state.effect).toMatch(limited?(i===35?/饱和|saturation/:/截止|cutoff/):/反相|Inversion/)
        expect(frame.querySelector('[data-spot=waveProbe]')?.getAttribute('data-name')).toBe(state.effect)
        expect(bjtguide.spec.sample(p,t,zh).metrics[3]?.value).toBe(state.effect)
      }
      expect(guideState(p,2,zh).phase).toBe(zh?'输入下降':'Falling input')
    }
  }
})

it('高侧截止与低侧饱和分别只在越过对应余量后出现，零点和另一半周不触发',()=>{
  const t=(input:number)=>Math.asin(input)*3/Math.PI
  for(const sign of [-1,1]){
    const passing=sign===1?10:9,other=sign===1?9:10,offset=sign===1?0:3
    for(const k of [.67999,.68001]){
      const time=offset+t(k)
      expect(guideState({mode:passing},time,true).wave.limit).toBe(k<.68?undefined:sign===1?'sat':'cut')
      for(const mode of [8,other])expect(guideState({mode},time,true).wave.limit).toBeUndefined()
    }
  }
})
