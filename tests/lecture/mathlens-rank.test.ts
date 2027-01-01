import {describe,expect,it} from 'vitest'
import {fiberAt,rankfiber} from '../../src/model/lecture/labs/mathlens-rank.js'

describe('秩、零空间、原像和试点',()=>{
  const p={first:1,second:1,k:1,lift:0}
  it('不同输入的差在核中，退到零目标才是核本身',()=>{
    const mid=fiberAt(p,3),end=fiberAt(p,6)
    expect(mid).toMatchObject({x:1,y:0,z:1,out:1,shape:'line',rank:2,nullity:1})
    expect(end).toMatchObject({x:0,y:1,z:1,out:1,shape:'line',rank:2,nullity:1})
    expect(fiberAt({...p,first:0,second:0},6)).toMatchObject({x:end.x-mid.x,y:end.y-mid.y,z:end.z-mid.z,out:0})
  })
  it('秩降为一，第二目标决定整张平面和无解的分界。小量沿原题判断',()=>{
    for(const c of [1,-1,1e-12,-1e-12]){
      expect(fiberAt({...p,k:0,second:c},3)).toMatchObject({shape:'empty',rank:1,nullity:2,possible:false,gap:Math.abs(c)})
    }
    for(const lift of [-1,-.2,0,.7,1]){
      const a=fiberAt({...p,second:0,k:0,lift},6)
      expect(a).toMatchObject({height:undefined,shape:'plane',hit:true,gap:0,rank:1,nullity:2,z:lift})
    }
  })
  it('点没命中不等于方程无解。负系数翻转高度。按矩阵乘法复算全部输出和距离',()=>{
    for(const k of [-1,0,1])for(const first of [-1,0,.7])for(const second of [-1,0,.3,1])
      for(const lift of [-1,0,1])for(const t of [0,1.23,3,6]){
        const params={first,second,k,lift},a=fiberAt(params,t)
        expect(a.x+a.y).toBeCloseTo(first,14)
        expect(k*a.z-a.out).toBeCloseTo(0,14)
        expect(Math.hypot(a.x+a.y-first,k*a.z-second)).toBeCloseTo(a.gap,14)
        expect(a.rank+a.nullity).toBe(3)
        expect(a.hit).toBe(a.possible&&(k===0||lift===0))
        expect(rankfiber.study.forecast!.read(params,6)).toBe(k===0?2:1)
      }
    expect(fiberAt({...p,k:-1,lift:1},3)).toMatchObject({shape:'line',hit:false,height:-1,gap:1})
  })
})
