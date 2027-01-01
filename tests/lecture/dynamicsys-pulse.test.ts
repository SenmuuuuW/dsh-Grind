import {describe,expect,it} from 'vitest'
import {corners,pulseAt,pulseEnd,pulseGraph,pulseconv} from '../../src/model/lecture/labs/dynamicsys-pulse.js'

const p={width:3,span:1.5,beta:1,probe:3.5}
describe('dynamicsys · pulseconv',()=>{
  it('两种零值、完整正瓣与负瓣、去除负瓣',()=>{
    expect(pulseAt(p,0)).toMatchObject({plus:0,minus:0,y:0})
    expect(pulseAt(p,1.5)).toMatchObject({plus:1.5,minus:0,y:1.5})
    expect(pulseAt(p,3)).toMatchObject({plus:1.5,minus:-1.5,y:0})
    expect(pulseAt(p,3.5)).toMatchObject({plus:1,minus:-1.5,y:-.5,negative:{start:.5,end:2},positive:{start:2,end:3}})
    expect(pulseAt(p,4.5)).toMatchObject({plus:0,minus:-1.5,y:-1.5})
    expect(pulseAt(p,6)).toMatchObject({plus:0,minus:0,y:0})
    expect(pulseconv.spec.sharedEnd).toBe(true)
    const other={...p,beta:0}
    expect(pulseEnd(other)).toBe(4.5)
    expect(pulseAt(other,3.5)).toMatchObject({negative:{length:0},plus:1,minus:0,y:1})
    expect(pulseAt(other,6).y).toBe(0)
    expect(pulseGraph(other,6).at(-1)).toEqual({t:6,y:0})
  })
  it('小数相接时面积严格为零，前后相邻时刻保持原符号',()=>{
    const d={...p,width:.7,span:.6,beta:.3}
    expect(corners(d)).toMatchObject({leave:1.3,clear:1.9})
    expect(pulseAt(d,1.3).plus).toBe(0)
    expect(pulseAt(d,1.9).minus).toBe(0)
    expect(pulseAt(d,1.9-Number.EPSILON).minus).toBeLessThan(0)
    const balance={...p,width:1.17,span:.7,beta:.3}
    expect(pulseAt(balance,1.66).y).toBe(0)
    expect(pulseAt(balance,1.66-Number.EPSILON).y).toBeGreaterThan(0)
    expect(pulseAt(balance,1.66+Number.EPSILON).y).toBeLessThan(0)
  })
  it('宽度互换、非格点和最大值用各折点的独立斜坡叠加核验',()=>{
    const ramp=(u:number)=>Math.max(0,u)
    for(const {width:a,span:d,beta:b} of [{width:.5,span:2,beta:.75},{width:4,span:.5,beta:1.5},{width:2.435,span:1.46,beta:.125},p]){
      const data={...p,width:a,span:d,beta:b}
      const input=(t:number)=>ramp(t)-ramp(t-a)
      const graph=pulseGraph(data,8)
      for(let j=1;j<graph.length;j++){
        const left=graph[j-1]!,right=graph[j]!,t=(left.t+right.t)/2
        const sum=input(t)-(1+b)*input(t-d)+b*input(t-2*d)
        expect(pulseAt(data,t).y).toBeCloseTo(sum,12)
        expect((left.y+right.y)/2).toBeCloseTo(sum,12)
      }
    }
  })
})
