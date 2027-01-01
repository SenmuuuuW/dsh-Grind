import {describe,expect,it} from 'vitest'
import {pitot,pitothead,speedAtHead} from '../../src/model/lecture/labs/mechanisms-pitot.js'
import {pitotLesson} from '../../tools/lessons/labs/mechanisms-pitot.js'

const p=pitotLesson.p!
describe('同高静压口、皮托管迎流口与等截面差压计',()=>{
  it('停流、半速和全速，抬高共同静压、流速翻倍和减半密度差',()=>{
    const full=pitot(p,8)!,faster=pitot({...p,speed:4},8)!,shift=pitot({...p,static:50},8)!
    expect(pitot(p,0)).toMatchObject({v:0,total:30,q:0,head:0,up:0,down:0})
    expect(pitot(p,4)).toMatchObject({v:1,q:.5,total:30.5,head:full.head/4})
    expect(full).toMatchObject({v:2,q:2,total:32})
    expect(full.head).toBeCloseTo(16.180444315,10)
    expect(shift).toMatchObject({v:2,q:2,total:52,head:full.head})
    expect(faster).toMatchObject({v:4,q:8,head:4*full.head})
    expect(pitot({...p,liquid:7300},8)).toMatchObject({q:2,head:2*full.head})
    expect(pitothead.study.forecast!.read(p,8)).toBe(2)
  })
  it('液体体积守恒。从两侧沿管走到低界面同一高度压强相等，拖液面可反求速度',()=>{
    for(const density of [1.2,800,1000])for(const speed of [0,.125,2,17])for(const t of [0,1.1,4,7,8]){
      const sample={...p,density,speed},s=pitot(sample,t)!
      expect(s.up+s.down).toBe(0)
      expect(s.up-s.down).toBe(s.head)
      expect(s.down).toBeLessThanOrEqual(0)
      const level=s.head/1000+1
      const left=s.base*1000+s.rho*9.81*(level-s.up/1000)+s.liquid*9.81*s.head/1000
      const right=s.total*1000+s.rho*9.81*(level-s.down/1000)
      expect(left).toBeCloseTo(right,8)
      expect(speedAtHead(sample,s.head)).toBeCloseTo(s.v,12)
    }
  })
  it('密度相等及倒置不适用，下一个可分辨的正密度差、微小动压和无逆流',()=>{
    for(const liquid of [1000,999.999]){
      const a={...p,liquid}
      expect(pitothead.spec.sample(a,8,true).issue).toBeTruthy()
      expect(speedAtHead(a,20)).toBeNull()
    }
    expect(pitot({...p,liquid:1000+2e-13},8)?.head).toBeGreaterThan(1e15)
    expect(pitot({...p,speed:1e-7,static:5000},8)?.q).toBeGreaterThan(0)
    expect(speedAtHead(p,-1)).toBeNull()
    expect(pitothead.cue.test('超声速皮托管')).toBe(false)
  })
})
