import {describe,expect,it} from 'vitest'
import {jointAt,jointtruss,onPin,truss} from '../../src/model/lecture/labs/mechanisms-truss.js'
import {trussLesson} from '../../tools/lessons/labs/mechanisms-truss.js'

const p=trussLesson.p!
describe('三杆桁架节点法',()=>{
  it('3–4–5 桁架、减半高度、顶点偏移及其余两杆恰好不受力的边界',()=>{
    expect(truss(p)).toMatchObject({ra:6,rb:6,ab:8,ac:-10,bc:-10})
    expect(truss({...p,height:1.5})).toMatchObject({ra:6,rb:6,ab:16})
    expect(truss({...p,apex:2})).toMatchObject({ra:9,rb:3,ab:6})
    expect(truss({...p,apex:0})).toMatchObject({ra:12,rb:0,ab:0,ac:-12,bc:0})
    expect(truss({...p,apex:8})).toMatchObject({ra:0,rb:12,ab:0,ac:0,bc:-12})
    expect(truss({...p,apex:8-1e-15})!.ab).toBeGreaterThan(0)
    expect(jointtruss.spec.sample({...p,apex:8+2e-15},6,true).issue).toBeTruthy()
    expect(truss({...p,load:0})).toMatchObject({ra:0,rb:0,ac:0,bc:0,ab:0})
  })
  it('全架力矩平衡，三节点各自闭合，同一杆对两端的力反向且同号标轴力',()=>{
    for(const load of [0,7.3,12])for(const height of [.5,3,25])for(const apex of [0,.1,4,7.9,8]){
      const s=truss({...p,load,height,apex})!
      expect(s.rb*s.L).toBeCloseTo(s.W*s.x,10)
      expect(s.ra+s.rb).toBeCloseTo(s.W,10)
      const pins=(['A','B','C'] as const).map(node=>onPin(s,node))
      for(const fs of pins){
        for(const axis of ['x','y'] as const)expect(fs.reduce((total,f)=>total+f[axis],0)).toBeCloseTo(0,10)
        for(const f of fs)expect(Math.hypot(f.x,f.y)).toBeCloseTo(Math.abs(f.value),10)
      }
      for(const key of ['AC','BC','AB']){
        const [a,b]=pins.flat().filter(f=>f.key===key)
        expect(a!.value).toBe(b!.value)
        expect(a!.x+b!.x).toBe(0)
        expect(a!.y+b!.y).toBe(0)
      }
    }
  })
  it('时间只改变所描的节点和力边，预测按 A 节点完整时的同一力值',()=>{
    expect([3,6,9].map(t=>jointAt(t).node)).toEqual(['C','A','B'])
    for(const t of [0,1,3,3.01,6,7,9])expect(jointtruss.spec.sample(p,t,true).metrics[0]!.value).toBe(8)
    expect(jointtruss.study.forecast!.read(p,6)).toBe(8)
    expect(jointtruss.cue.test('超静定桁架内力')).toBe(false)
  })
})
