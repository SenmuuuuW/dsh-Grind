import {describe,expect,it} from 'vitest'
import {shaft,shafttwist,wallTimes} from '../../src/model/lecture/labs/mechanisms-shaft.js'
import {shaftLesson} from '../../tools/lessons/labs/mechanisms-shaft.js'

const p=shaftLesson.p!
describe('圆轴纯扭转',()=>{
  it('由环形面积元积分得 J，扭矩统一成 N·mm，弹性模量统一成 MPa',()=>{
    const s=shaft(p,8)!,solid=shaft({...p,inner:0},8)!
    expect(s.J).toBeCloseTo(75000*Math.PI,9)
    expect(s.peak).toBeCloseTo(8.48826363157,10)
    expect(s.phi).toBeCloseTo(.004244131816,10)
    expect(s.deg).toBeCloseTo(.243170840742,10)
    expect(s.strain).toBeCloseTo(s.R*s.phi/s.L,12)
    expect(s.areaRatio).toBe(.75)
    expect(s.polarRatio).toBe(.9375)
    expect(s.peak/solid.peak).toBeCloseTo(16/15,12)
    expect(solid.peak).toBeCloseTo(7.95774715459,10)
    expect(shafttwist.study.forecast!.read(p,8)).toBe(s.peak)
    for(const patch of [{length:1600},{shear:40}]){
      const a=shaft({...p,...patch},8)!
      expect(a.deg).toBe(2*s.deg)
      expect(a.peak).toBe(s.peak)
    }
  })
  it('内壁有应力，孔内无读数，实心轴心才读零。反向只改符号',()=>{
    const base=shaft(p,8)!
    expect([0,2,2.001,4,5.999,6,8].map(t=>shaft(p,t)!.local)).toEqual([-base.peak,-base.peak/2,null,null,null,base.peak/2,base.peak])
    expect(shafttwist.spec.sample(p,4,true).metrics[1]!.value).toBe('孔内无材料')
    expect(shaft({...p,inner:0},4)?.local).toBe(0)
    expect(shaft({...p,torque:0},8)).toMatchObject({local:0,peak:0,deg:0})
    expect(shaft({...p,torque:0},4)?.local).toBeNull()
    expect(shaft({...p,torque:-100},8)).toMatchObject({peak:base.peak,deg:-base.deg,local:-base.peak})
    expect(shaft({...p,torque:-100},0)?.local).toBe(base.peak)
  })
  it('小数半径准确停在两内壁，内外径相等即报错，极薄壁保持正的 J',()=>{
    for(const [outer,inner] of [[15.1,11.6],[32,2.7],[20,19.95]] as const){
      const u={...p,outer,inner},[l,r]=wallTimes(outer,inner)
      for(const [t,x] of [[l,-inner],[r,inner]] as const){
        const a=shaft(u,t)!
        expect(a.x).toBe(x)
        expect(a.local).toBe(a.slope*x)
      }
      expect(shaft(u,l+1e-10)!.local).toBeNull()
      expect(shaft(u,r-1e-10)!.local).toBeNull()
    }
    expect(shaft({...p,inner:20-4e-15},8)!.J).toBeGreaterThan(0)
    for(const inner of [20,20.00001])expect(shafttwist.spec.sample({...p,inner},4,true).issue).toBeTruthy()
    expect(shafttwist.cue.test('非圆截面轴扭转')).toBe(false)
  })
})
