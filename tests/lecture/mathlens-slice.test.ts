import {describe,expect,it} from 'vitest'
import {jointslice,sliceAt} from '../../src/model/lecture/labs/mathlens-slice.js'

describe('连续条件密度 · 截线与条带',()=>{
  const p={anchor:.5,edge:.9,cut:.3}
  it('整带、半带、零宽时分别得到 3/7、1/2、3/5',()=>{
    const full=sliceAt(p,0),half=sliceAt(p,3),line=sliceAt(p,6)
    expect(full.mass).toBeCloseTo(.56,14)
    expect(full.joint).toBeCloseTo(.24,14)
    expect(full.prob).toBeCloseTo(3/7,14)
    expect(half.mass).toBeCloseTo(.24,14)
    expect(half.joint).toBeCloseTo(.12,14)
    expect(half.prob).toBeCloseTo(.5,14)
    expect(line).toMatchObject({line:true,mass:0,joint:0,marginal:1,height:2,prob:.6})
    expect(jointslice.study.forecast!.read(p,6)).toBe(60)
    expect(sliceAt({...p,anchor:.4},6).prob).toBeCloseTo(.75,14)
    expect(sliceAt({...p,anchor:.4,cut:.5},6).prob).toBe(1)
  })
  it('正宽时从边缘 CDF 作差独立复算。右图截线面积等于 1 并且阴影面积等于条件概率',()=>{
    for(const anchor of [.05,.5,1])for(const edge of [0,.05,.2,.5,.9,1])
      for(const cut of [0,.05,.23,.5,.73,1])for(const t of [0,2.1,6]){
        const a=sliceAt({anchor,cut,edge},t),{l,r,density:g}=a
        const marginal=(x:number)=>x*x
        const joint=(x:number)=>x<=cut?x*x:cut*(2*x-cut)
        expect(a.mass).toBeCloseTo(marginal(r)-marginal(l),13)
        expect(a.joint).toBeCloseTo(joint(r)-joint(l),13)
        const under=(c:number)=>{
          const right=Math.min(c,r),base=Math.min(c,l)
          return base*g(0)+(right-base)*(g(base)+g(right))/2
        }
        expect(under(1)).toBeCloseTo(1,13)
        expect(under(cut)).toBeCloseTo(a.prob,13)
        expect(g(-.0001)).toBe(0)
        expect(g(r+.0001)).toBe(0)
        expect(a.prob).toBeGreaterThanOrEqual(0)
        expect(a.prob).toBeLessThanOrEqual(1)
      }
  })
  it('从左右两侧趋近同一截面。极窄条带和完全重合都不取 0/0',()=>{
    for(const edge of [.5-1e-12,.5,.5+1e-12])for(const t of [0,5.9999999,6]){
      const a=sliceAt({...p,edge},t)
      expect(a.prob).toBeCloseTo(.6,10)
      expect(a.height).toBeCloseTo(2,10)
      expect(a.density(.3)).toBeCloseTo(2,10)
    }
    const tiny=sliceAt({anchor:1,edge:0,cut:1e-12},0)
    expect(tiny.prob).toBeCloseTo(2e-12-1e-24,23)
  })
})
