import {describe,expect,it} from 'vitest'
import {crank,crankScale,crankTime,slidercrank} from '../../src/model/lecture/labs/mechanisms-crank.js'
import {crankLesson} from '../../tools/lessons/labs/mechanisms-crank.js'

const p=crankLesson.p!
describe('对心曲柄滑块',()=>{
  it('对照 25–60–65 直角三角形、速度、推力矩、两侧死点',()=>{
    const a=crank(p,2)!,b=crank(p,6)!
    expect(a).toMatchObject({x:60,deg:90,ax:0,ay:25,torque:3,thrust:130,seconds:.25})
    expect(a.velocity).toBeCloseTo(-50*Math.PI,10)
    expect(b).toMatchObject({x:60,deg:270,ax:0,ay:-25,torque:-3,seconds:.75})
    expect(crank({...p,rpm:120},6)).toMatchObject({x:60,torque:-3,seconds:.375,velocity:2*b.velocity})
    for(const t of [0,4,8]){
      expect(crank(p,t)).toMatchObject({dead:true,x:t===4?40:90,torque:0,velocity:0,arm:0})
    }
    expect(crank(p,4-1e-9)!.torque).toBeGreaterThan(0)
    expect(crank(p,4+1e-9)!.torque).toBeLessThan(0)
  })
  it('闭环不伸缩、沿轨拖动保持半圈、力矩等于轴力乘有向力臂',()=>{
    for(const rod of [25.001,65,200])for(let i=0;i<=80;i++){
      const t=i/10,a=crank({...p,rod},t)!
      expect(Math.hypot(a.ax,a.ay)).toBeCloseTo(a.r,10)
      expect(Math.hypot(a.x-a.ax,a.ay)).toBeCloseTo(rod,10)
      expect(a.hx*a.run-a.hy*a.ay).toBeCloseTo(0,9)
      expect(a.thrust*a.arm/1000).toBeCloseTo(a.torque,10)
      expect(crankTime(a.r,rod,a.x,t>4)).toBeCloseTo(t,6)
    }
    expect(crank(p,4)!.dead).toBe(true)
    expect(crankTime(25,65,0,true)).toBe(4)
    expect(crankTime(25,65,100,false)).toBe(0)
  })
  it('等长或短杆有说明，不虚构完整转动。先猜按原尺寸定尺',()=>{
    for(const rod of [25,24]){
      const q={...p,rod}
      expect(crank(q,2)).toBeNull()
      expect(slidercrank.spec.sample(q,2,true).issue).toBeTruthy()
      expect(slidercrank.spec.sample(q,2,false).metrics.every(m=>m.value==='—')).toBe(true)
    }
    expect(slidercrank.study.forecast!.read(p,2)).toBe(60)
    expect(crankScale(p).min).toBeLessThan(40)
    expect(crankScale(p).max).toBeGreaterThan(90)
    expect(slidercrank.cue.test('偏置曲柄滑块机构')).toBe(false)
  })
})
