import {expect,it} from 'vitest'
import {rulerFor} from '../../src/model/lecture/physics/controls.js'
import {bufferpair} from '../../src/model/lecture/labs/biomol-buffer.js'
import {apparent,enzrate,inhibition,rateAt,rateFrame} from '../../src/model/lecture/labs/biomol-enzyme.js'
import {mbHalf,oxygenAt,oxygenFrame,oxygenShare,oxybind} from '../../src/model/lecture/labs/biomol-oxygen.js'

const oxygen={pressure:26,p50:26,hill:2.8}
it('Hb 半饱和时平均结合两个 O₂，Mb 的 2.8 Torr 与指数 2.8 不混用',()=>{
  const a=oxygenFrame(oxygen,6)
  expect(a.hb).toBe(.5)
  expect(a.mb).toBeCloseTo(26/28.8,14)
  expect(a.mean).toBe(2)
  const marks=oxybind.moments(oxygen,6)
  const low=oxygenFrame(oxygen,marks.find(m=>m.key==='mb')!.t)
  expect(low.pressure).toBe(mbHalf)
  expect(low.mb).toEqual(.5)
  expect(low.hb).toBeLessThan(.01)
  expect(oxygenFrame(oxygen,0)).toMatchObject({hb:0,mb:0,mean:0})
})

it('影响半饱和位置与斜率的是不同参数，Hb 位点数保持 4',()=>{
  for(const p50 of [1,2.8,26,26.017,60])for(const hill of [1,1.2,2.8,4]){
    const p={p50,hill,pressure:100}
    const center=oxygenAt(p,p50)
    expect(center.hb).toBe(.5)
    const h=p50*1e-5
    const derivative=(oxygenShare(p50+h,p50,hill)-oxygenShare(p50-h,p50,hill))/(2*h)
    expect(derivative).toBeCloseTo(hill/(4*p50),8)
    for(const v of [.01,2.8,p50/2,p50,Math.min(100,p50*2),100]){
      const a=oxygenAt(p,v)
      expect(a.mean).toEqual(4*a.hb)
      expect(a.mb).toEqual(v/(v+mbHalf))
      if(hill===1||v===p50)expect(a.hb).toBe(a.independent)
      else if(v<p50)expect(a.hb).toBeLessThan(a.independent)
      else expect(a.hb).toBeGreaterThan(a.independent)
    }
    expect(oxygenShare(p50/2,p50,hill)+oxygenShare(2*p50,p50,hill)).toBeCloseTo(1,14)
    const stops=oxybind.moments(p,6)
    expect(stops.every((m,i)=>!i||m.t>stops[i-1]!.t)).toBe(true)
    expect(oxygenFrame(p,stops.find(m=>m.key==='hb'||p50===mbHalf&&m.key==='mb')!.t).hb).toBe(.5)
  }
})
it('独立位点与 Mb 可有相同占有率，但平均每个蛋白质所带的氧数不同',()=>{
  const p={p50:mbHalf,hill:1,pressure:13.12345}
  const a=oxygenFrame(p,6)
  expect(a.pressure).toBe(13.12345)
  expect(a.hb).toEqual(a.mb)
  expect(a.mean).toBeCloseTo(4*a.mb,13)
  expect(oxygenFrame({pressure:13,p50:26,hill:2.8},6).hb).toBeCloseTo(.125558665,8)
})

const enzyme={vmax:120,km:2,s:2,alpha:2,prime:1}
it.each([
  [1,1,60,120,2,0],[2,1,40,120,4,1],[1,2,40,60,1,2],[2,2,30,60,2,3],[3,2,24,60,3,4],[1.5,2,240/7,60,1.5,4],
] as const)('因子 α=%s、α′=%s 的初速和表观参数', (alpha,prime,v,limit,km,mode)=>{
  const p={...enzyme,alpha,prime},a=rateFrame(p,6)
  expect(a.v).toBeCloseTo(v,12)
  expect(a.free).toBe(60)
  expect(a).toMatchObject({vmax:limit,km,mode})
  expect(a.es).toBeCloseTo(a.v/p.vmax,13)
  expect(rateAt(p,a.km).v).toBeCloseTo(a.vmax/2,10)
  expect(a.ei>0).toBe(alpha>1)
  expect(a.esi>0).toBe(prime>1)
})

it('同一个初速可以来自不同的抑制方式，不能用一个数据点识别机制',()=>{
  const uncompetitive={...enzyme,alpha:1,prime:2}
  expect(rateAt(enzyme,2).v).toBe(rateAt(uncompetitive,2).v)
  expect(rateAt(enzyme,4).v).not.toBe(rateAt(uncompetitive,4).v)
  expect(rateAt(enzyme,4).es).toBe(.5)
  expect(rateAt({...enzyme,prime:2},2)).toMatchObject({e:.25,es:.25,ei:.25,esi:.25})
  expect(apparent({...enzyme,alpha:2.0000001,prime:2}).mode).toBe(4)
  expect(apparent({...enzyme,alpha:2,prime:2}).mode).toBe(3)
})

it('各状态非负且守恒，边界与回看均按同一条速率曲线计算',()=>{
  for(const {alpha,prime} of inhibition)for(const km of [.1,2,2.001,5])for(const vmax of [.001,120,100000]){
    const p={s:20,alpha,prime,km,vmax}
    const {km:half,vmax:limit}=apparent(p)
    const stops=enzrate.moments(p,6)
    const mark=stops.find(m=>m.key==='half'||(m.key==='normal'&&half===km))
    expect(rateFrame(p,mark!.t).v).toBeCloseTo(limit/2,8)
    let last=-1
    for(const s of [0,.1,2.7,7.234566,20]){
      const a=rateAt(p,s)
      expect(a.e+a.es+a.ei+a.esi).toBeCloseTo(1,13)
      expect(Math.min(a.e,a.es,a.ei,a.esi)).toBeGreaterThanOrEqual(0)
      expect(a.v).toBeGreaterThan(last)
      expect(a.v).toBeLessThan(limit)
      expect(a.v).toBeCloseTo(limit*s/(half+s),8)
      expect(a.v).toBeLessThanOrEqual(a.free+1e-10)
      if(!s)expect(a.v).toBe(0)
      last=a.v
    }
  }
})

it('底物的局部量尺能跨越表观半速点并保留非整格题给值',()=>{
  const s=enzrate.spec.controls.find(c=>c.key==='s')!
  for(const p of [enzyme,{s:.017,km:.1223,vmax:.02896,alpha:1.233,prime:2.6789},
    {s:20,km:5,vmax:1e5,alpha:4,prime:1}]){
    const r=rulerFor(s,p.s,p),half=apparent(p).km
    expect(r.min).toBeLessThanOrEqual(Math.min(p.s,half))
    expect(r.max).toBeGreaterThanOrEqual(Math.max(p.s,half))
    expect(r.notch).toEqual(half)
    if(p.s<.1)expect(r.max).toBeLessThan(.2)
  }
})
it('生化提示词区分氧结合、酸碱缓冲和计算机内存缓存',()=>{
  for(const q of ['网络队列的缓冲容量','TCP buffer capacity','缓冲容量是 256 MB','buffer capacity in bytes']){
    expect(bufferpair.cue.test(q),q).toBe(false)
  }
  for(const q of ['缓冲容量与浓度有关吗','How does buffer capacity change?','Henderson–Hasselbalch']){
    expect(bufferpair.cue.test(q),q).toBe(true)
  }
  expect(oxybind.cue.test('256 MB memory binding')).toBe(false)
  expect(oxybind.cue.test('Mb oxygen binding')).toBe(true)
  expect(oxybind.cue.test('Hb 和 Mb 的氧结合曲线')).toBe(true)
  expect(enzrate.cue.test('米—曼方程')).toBe(true)
})
