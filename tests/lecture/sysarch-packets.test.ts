import {describe,it,expect} from 'vitest'
import {trainAt,trainPlan,trainScale,train} from '../../src/model/lecture/labs/sysarch-packets.js'

const p={size:1000,count:3,rateIn:8,rateOut:4,propIn:1,propOut:1}

describe('packettrain · two links, one FIFO',()=>{
  it('matches each leading and trailing edge with complete-packet forwarding',()=>{
    const a=trainPlan(p)
    expect(a.packets).toEqual([
      {id:1,start:0,sent:1,head:1,full:2,wait:0,send:2,out:4,front:3,done:5},
      {id:2,start:1,sent:2,head:2,full:3,wait:1,send:4,out:6,front:5,done:7},
      {id:3,start:2,sent:3,head:3,full:4,wait:2,send:6,out:8,front:7,done:9},
    ])
    expect(trainAt(p,1)).toMatchObject({received:0,serving:undefined})
    expect(trainAt(p,4)).toMatchObject({received:3,serving:{id:2},waiting:[{id:3}],waited:0})
    expect(trainAt(p,5.75)).toMatchObject({delivered:1,waited:1.75})
    expect(trainAt(p,6)).toMatchObject({serving:{id:3},waiting:[],waited:2})
    expect(trainAt(p,8)).toMatchObject({serving:undefined,delivered:2})
    expect(trainAt(p,9)).toMatchObject({delivered:3})
  })
  it('separates arrival from propagation, treats simultaneous edges atomically and never adds phantom queueing',()=>{
    const q={...p,size:200,propIn:.1,propOut:.1,rateOut:8}
    expect(trainAt(q,.3)).toMatchObject({received:1,serving:{id:1}})
    expect(trainAt(q,.3-Number.EPSILON)).toMatchObject({received:0,serving:undefined})
    expect(trainAt(q,.5)).toMatchObject({waiting:[],serving:{id:2},end:1})
    expect(trainPlan({...q,rateOut:7.9999999999}).last.wait).toBeGreaterThan(0)
    expect(trainPlan({...q,rateOut:8.0000000001}).last.wait).toBe(0)
    expect(trainAt({...p,rateOut:8},4)).toMatchObject({serving:{id:3},waiting:[],end:6})
    expect(trainAt({...p,count:1,propIn:0,propOut:0},1)).toMatchObject({delivered:0,received:1,serving:{id:1},end:3})
  })
  it('agrees with the bottleneck formula for both directions and keeps every stop on the timeline',()=>{
    for(const size of [1,777,1000000])for(const count of [1,3,6])for(const rateIn of [.1,3.5,1000])for(const rateOut of [.1,3.5,1000])
    for(const [propIn,propOut] of [[0,0],[.1,.4],[1000,999.999999]] as const){
      const q={size,count,rateIn,rateOut,propIn,propOut},a=trainPlan(q)
      const t1=8*size/1000/rateIn,t2=8*size/1000/rateOut
      expect(a.end).toBeCloseTo(propIn+propOut+t1+t2+(count-1)*Math.max(t1,t2),8)
      expect(a.last.wait).toBeCloseTo((count-1)*Math.max(0,t2-t1),8)
      expect(a.end).toBeLessThan(trainScale(q).max)
      expect(a.packets.every((b,i)=>b.send>=b.full&&(!i||b.send>=a.packets[i-1]!.out))).toBe(true)
      expect(train.moments(q,a.end).every(m=>m.t>=0&&m.t<=a.end)).toBe(true)
    }
  })
})
