import {describe,expect,it} from 'vitest'
import {decode,iqAt,iqdecision,points,project,receive,symbolTime as T,voltage} from '../../src/model/lecture/labs/dynamicsys-iq.js'

const p={symbol:0,di:-1.4,dq:-.2}
describe('dynamicsys · iqdecision',()=>{
  it('两个正交支路给出当前波形与投影，完整符号之前不判',()=>{
    expect(iqAt(p,0)).toMatchObject({tx:1,rx:-.4,estimate:{i:0,q:0},decision:undefined})
    expect(iqAt(p,T/8)).toMatchObject({tx:-1,rx:-.8})
    expect(iqAt(p,T/2)).toMatchObject({estimate:{i:-.2,q:.4},decision:undefined})
    expect(iqAt(p,T-Number.EPSILON*T).decision).toBeUndefined()
    expect(iqdecision.study.frame!(p,T-Number.EPSILON*T,true)).toBe('t < 1 ms')
    expect(iqdecision.spec.sample(p,T/2,true).metrics[0]!.value).toBe('—')
    expect(iqAt(p,T)).toMatchObject({tx:1,rx:-.4,estimate:{i:-.4,q:.8},decision:{chosen:{bits:'10'},errors:1}})
    expect(iqAt(p,9*T)).toEqual(iqAt(p,T))
    expect(iqAt({...p,di:-.6},T).decision).toMatchObject({chosen:{bits:'00'},errors:0})
    expect(iqAt({...p,dq:-1.1},T).decision).toMatchObject({chosen:{bits:'11'},errors:2})
  })
  it('轴上和原点保留全部最近点，相邻浮点数不误判为平局',()=>{
    const tie=iqAt({...p,di:-1},T).decision!
    expect(tie.candidates.map(pt=>pt.bits)).toEqual(['00','10'])
    expect(tie.chosen.bits).toBe('00')
    expect(iqAt({...p,di:-1-Number.EPSILON},T).decision!.chosen.bits).toBe('10')
    expect(iqAt({...p,di:-1+Number.EPSILON},T).decision!.candidates).toHaveLength(1)
    expect(iqAt({...p,dq:-1},T).decision!.candidates.map(pt=>pt.bits)).toEqual(['10','11'])
    for(const a of points){
      const b={symbol:a.k,di:-a.i,dq:-a.q}
      const at=iqAt(b,T),d=at.decision!
      expect(at.rx).toEqual(0)
      expect(d.candidates).toHaveLength(4)
      expect(d.chosen.bits).toBe('00')
      expect(d.errors).toBe(a.k%2+Math.floor(a.k/2))
      expect(iqAt({...b,di:0,dq:0},T).decision!.errors).toBe(0)
    }
  })
  it('用中点积分独立复算任意时刻的两路投影，再穷举四点距离',()=>{
    const N=4096
    for(const a of points)for(const z of [.135,.3313,.772,1]){
      const {received:v}=receive({symbol:a.k,di:-1.7725,dq:.385})
      let i=0,q=0
      for(let j=0;j<N;j++){
        const u=(j+.5)*z/N,c=Math.cos(4*Math.PI*u),s=Math.sin(4*Math.PI*u),r=voltage(v,u)
        i+=r*c*2*z/N
        q-=r*s*2*z/N
      }
      expect(project(v,z).i).toBeCloseTo(i,6)
      expect(project(v,z).q).toBeCloseTo(q,6)
      const nearest=points.map(pt=>({pt,d:Math.hypot(pt.i-v.i,pt.q-v.q)})).sort((a,b)=>a.d-b.d)[0]!
      expect(decode(v,a.k).chosen.bits).toBe(nearest.pt.bits)
    }
  })
})
