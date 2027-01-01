import {expect,it} from 'vitest'
import {acState,ceequiv,emfollower} from '../../src/model/lecture/labs/bjtguide-ac.js'

it('同一静态点，集电极取反相增益，射极看含基流的分压',()=>{
  const p={ic:1,beta:100,vt:25,rc:2,re:2}
  expect(acState(p,false)).toMatchObject({gm:40,rpi:2.5,rin:2.5,gain:-80})
  expect(acState(p,true)).toMatchObject({gm:40,rpi:2.5,reflected:202,rin:204.5,gain:202/204.5})
  expect(acState({...p,beta:200,rc:1},false)).toMatchObject({rpi:5,gain:-40})
  expect(acState({...p,re:.1},true).gain).toBeCloseTo(10.1/12.6,13)
})
it('小信号增益保持原题精度，跨导换算和输入端电流守恒，极值也落在预测尺上',()=>{
  for(const ic of [.01,1.238,10])for(const vt of [15,25.86,40])for(const beta of [20,99.5,500])for(const load of [.05,2.49,100]){
    const p={ic,vt,beta,rc:load,re:load}
    for(const f of [false,true]){
      const a=acState(p,f),m=f?emfollower:ceequiv
      const q=m.study.forecast!,scale=q.scale(p)
      expect(a.gm*a.rpi).toBeCloseTo(beta,10)
      if(f){
        expect(a.gain).toBeGreaterThan(0)
        expect(a.gain).toBeLessThan(1)
        expect(a.gain/load).toBeCloseTo((beta+1)/a.rin,10)
      }else expect(a.gain).toBeCloseTo(-ic*1000*load/vt,9)
      expect(q.read(p,6)).toBe(a.gain)
      expect(a.gain).toBeGreaterThanOrEqual(scale.min)
      expect(a.gain).toBeLessThanOrEqual(scale.max)
      for(const t of [0,1.5,3,4.5,6])expect(m.spec.sample(p,t,true).metrics[0]!.value).toBe(a.gain)
    }
  }
})
