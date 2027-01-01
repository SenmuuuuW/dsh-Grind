import {expect,it} from 'vitest'
import {currentSplit,differential,diffpair} from '../../src/model/lecture/labs/bjtguide-pair.js'
import {checkModel,measured} from '../../src/model/lecture/physics/registry.js'

it('差分输入从等电位扫到原题，半程与终点用各自的电压，反接只交换支路',()=>{
  const p={it:2,vd:25,vt:25}
  const left=2*Math.E/(1+Math.E),right=2/(1+Math.E)
  expect(differential(p,0)).toMatchObject({vd:0,i1:1,i2:1,delta:0,g0:40})
  expect(differential(p,3).vd).toBe(12.5)
  expect(differential(p,3).delta).toBeCloseTo(2*Math.tanh(.25),13)
  const a=differential(p,6)
  expect(a.ratio).toBeCloseTo(Math.E,13)
  expect(a.i1).toBeCloseTo(left,13)
  expect(a.i2).toBeCloseTo(right,13)
  expect(a.delta).toBeCloseTo(left-right,13)
  expect(differential({...p,vd:-25},6)).toMatchObject({i1:a.i2,i2:a.i1,delta:-a.delta})
  expect(diffpair.spec.sample(p,6,true).metrics[4]!.value).toBe('vC₁ < vC₂')
  expect(diffpair.spec.sample({...p,vd:-25},6,false).metrics[4]!.value).toBe('vC₁ > vC₂')
  expect(differential({...p,vd:0},6)).toMatchObject({vd:0,delta:0})
  expect(differential({...p,vd:100,it:1},6).delta).toBe(differential({...p,vd:100},6).delta/2)
})
it('有限范围内两管仍导通，电流守恒，电流差小于尾流，微小差分不被抵消',()=>{
  for(const it of [.01,1.027,20])for(const vt of [15,25.86,40])for(const vd of [-200,-.00001,0,12.5,200]){
    const {i1,i2,delta}=currentSplit(it,vd,vt)
    expect(i1+i2).toBeCloseTo(it,12)
    expect(i1-i2).toBeCloseTo(delta,12)
    expect(differential({it,vd,vt},6).ratio).toBeCloseTo(i1/i2,8)
    expect(Math.log(i1/i2)).toBeCloseTo(vd/vt,12)
    expect(i1).toBeGreaterThan(0)
    expect(i2).toBeGreaterThan(0)
    expect(Math.abs(delta)).toBeLessThan(it)
    expect(diffpair.study.forecast!.read({it,vd,vt},6)).toBe(delta)
    expect(checkModel({type:'physics',model:'diffpair',id:'test',params:[{key:'it',value:it},{key:'vt',value:vt},{key:'vd',value:vd}]})).toEqual([])
  }
  const extreme=diffpair.spec.sample({it:.01,vd:200,vt:15},6,false).metrics
  expect(measured(extreme[0]!)).toBe('0.00999997 mA')
  expect(measured(extreme[2]!)).not.toBe('0 mA')
  expect(currentSplit(2,1e-16,25).delta).toBeGreaterThan(0)
  expect(checkModel({type:'physics',model:'diffpair',id:'test',params:[{key:'vd',value:200.1}]})).not.toEqual([])
})
