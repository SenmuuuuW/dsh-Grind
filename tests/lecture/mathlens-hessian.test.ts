import {describe,expect,it} from 'vitest'
import {hessianAt,hessiancut} from '../../src/model/lecture/labs/mathlens-hessian.js'

describe('在驻点转动竖直截面',()=>{
  const p={mixed:1.5,fourth:0,probe:1}
  it('坐标轴都向上，对角线向下。预测在对角线取数',()=>{
    expect(hessianAt(p,0)).toMatchObject({angle:0,quad:1,z:1})
    expect(hessianAt(p,6)).toMatchObject({angle:90,quad:1,z:1})
    expect(hessianAt(p,3)).toMatchObject({angle:45,quad:-.5,z:-.5,D:-5,state:'saddle'})
    expect(hessiancut.spec.predictAt).toBe('diagonal')
    expect(hessiancut.study.forecast!.read(p,3)).toBe(-.5)
    expect(hessianAt({...p,mixed:2},1).quad).toBe(0)
    expect(hessianAt({...p,mixed:2},5).quad).toBe(0)
  })
  it('D=0 只约束二次项。检查四次项和两边紧邻条件',()=>{
    const at=(mixed:number,fourth:number,probe=1)=>hessianAt({mixed,fourth,probe},3)
    expect(at(1,1)).toMatchObject({quad:0,D:0,z:1,state:'strict'})
    expect(at(1,0)).toMatchObject({quad:0,D:0,z:0,state:'flat'})
    expect(at(1,-1)).toMatchObject({quad:0,D:0,z:-1,state:'saddle'})
    expect(at(1-Number.EPSILON,-1).state).toBe('strict')
    expect(at(1+Number.EPSILON,1).state).toBe('saddle')
    expect(hessianAt({...p,mixed:1},3-1e-9).z).toBeGreaterThan(0)
    expect(at(.5,-1)).toMatchObject({D:3,z:-.5,state:'strict'})
    expect(at(.5,-1,.5)).toMatchObject({D:3,z:.0625,state:'strict'})
    expect(at(1.5,1)).toMatchObject({D:-5,z:.5,state:'saddle'})
  })
  it('用原坐标直接代入，核对投影曲面的高度、截面函数和采样点',()=>{
    for(const mixed of [0,.75,1,1.5,2])for(const fourth of [-1,0,1])for(const t of [0,1,1.35,3,4.23,5,6]){
      const a=hessianAt({mixed,fourth,probe:.3},t),phi=Math.PI*t/12
      for(const s of [-1,-.4,0,.3,.6,1]){
        const x=s*Math.cos(phi),y=-s*Math.sin(phi)
        const z=x*x+y*y+2*mixed*x*y+fourth*((x-y)/Math.SQRT2)**4
        expect(a.section(s)).toBeCloseTo(z,13)
        expect(a.surface(a.u*s,a.v*s)).toBeCloseTo(z,13)
        if(s===.3)expect(a.z).toBeCloseTo(z,13)
      }
    }
  })
})
