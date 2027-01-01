import {describe,expect,it} from 'vitest'
import {halfCycle,halfrect,sine} from '../../src/model/lecture/labs/signalguide-half.js'
import {invamp,inverter} from '../../src/model/lecture/labs/signalguide-inv.js'

const h={vp:1.4,drop:.7,rl:1,hz:50},i={vin:1,rin:10,rf:30,limit:6}

it('题名区分反相与非反相、单管正向与负向或滤波电路',()=>{
  for(const s of ['反相比例运放','求反相放大器的输出','Inverting amplifier','op-amp inverting gain'])
    expect(invamp.cue.test(s),s).toBe(true)
  for(const s of ['同相放大器','运放的非反相增益','运放接成非反相比例','non-inverting amplifier','op-amp non inverting gain','non‑inverting op-amp'])
    expect(invamp.cue.test(s),s).toBe(false)
  for(const s of ['正半波整流','不带滤波的半波整流','不带电容滤波的半波整流','Unfiltered half-wave rectifier'])
    expect(halfrect.cue.test(s),s).toBe(true)
  for(const s of ['负半波整流','桥式全波整流','半波整流加电容滤波','带滤波的半波整流','negative half-wave rectifier','half-wave rectifier with a filter'])
    expect(halfrect.cue.test(s),s).toBe(false)
})

describe('单管正向半波整流',()=>{
  it('同步两波形，导通门槛只接触，无电流。频率只改变实际时间',()=>{
    const b=halfCycle(h)
    expect(b.angle).toBeCloseTo(120,11)
    expect(b.on).toBe(.5)
    expect(b.at(b.on)).toMatchObject({vin:.7,v:0,current:0,edge:true,live:false})
    expect(b.at(b.off)).toMatchObject({v:0,current:0,edge:true,live:false})
    expect(b.at(b.on+1e-9).v).toBeGreaterThan(0)
    expect(b.at(b.off+1e-9).live).toBe(false)
    expect(b.at(1.5)).toMatchObject({vin:1.4,vd:.7,v:.7,current:.7,ms:5})
    expect(b.at(4.5)).toMatchObject({vin:-1.4,vd:-1.4,v:0,current:0,ms:15})
    expect(halfCycle({...h,hz:100,rl:2}).at(1.5)).toMatchObject({ms:2.5,v:.7,current:.35})
    for(const t of [0,3,6])expect(sine(t)).toBe(0)
  })
  it('独立积分检验整周期平均、有效值和两端极限',()=>{
    for(const drop of [0,.3,.7,1.38,1.4,2]){
      const b=halfCycle({...h,drop})
      let area=0,square=0
      const n=50000
      for(let k=0;k<n;k++){
        const v=Math.max(0,1.4*Math.sin(2*Math.PI*k/n)-drop)
        area+=v/n
        square+=v*v/n
      }
      expect(b.avg).toBeCloseTo(area,8)
      expect(b.rms).toBeCloseTo(Math.sqrt(square),8)
    }
    const ideal=halfCycle({...h,drop:0})
    expect(ideal.avg).toBe(1.4/Math.PI)
    expect(ideal.rms).toBe(.7)
    expect(ideal.angle).toBe(180)
    for(const zero of [0,3,6])expect(ideal.at(zero)).toMatchObject({vin:0,v:0,edge:true,live:false,current:0})
    expect(halfCycle({...h,drop:1.4}).at(1.5)).toMatchObject({edge:true,current:0})
    expect(halfCycle({...h,drop:1.4+1e-12}).angle).toBe(0)
    const narrow=halfCycle({...h,drop:1.4-1e-12})
    expect(narrow.avg).toBeGreaterThan(0)
    expect(narrow.rms).toBeGreaterThan(narrow.avg)
    expect(narrow.rms).toBeLessThan(narrow.peak)
  })
  it('没有给 R 和 f 时只计算电压和相位',()=>{
    const p={...h,rl:0,hz:0}
    expect(halfCycle(p).at(1.5)).toMatchObject({ms:null,current:null,phase:90,v:.7})
    expect(halfrect.given!(p,true)).not.toMatch(/Hz|kΩ/)
    expect(halfrect.spec.sample(p,1.5,false).metrics.map(r=>r.value)).toEqual(expect.arrayContaining(['R unknown','f unknown']))
  })
})

describe('反相负反馈、限幅与虚地',()=>{
  it('正负输入与同相端接地，零输出不产生负零，未设限时不虚构电源轨',()=>{
    expect(inverter(i,0)).toMatchObject({vin:0,output:0,current:0,minus:0})
    expect(inverter(i,6)).toMatchObject({output:-3,minus:0,current:.1,gain:-3})
    expect(inverter({...i,vin:-1},6)).toMatchObject({output:3,minus:0,current:-.1})
    expect(inverter({...i,vin:7,limit:0},6)).toMatchObject({output:-21,knee:null,clipped:false})
  })
  it('十进制临界点与两侧分开，关键帧重算正确',()=>{
    const p={...i,vin:.1,rf:3,rin:1,limit:.3}
    expect(inverter(p,6)).toMatchObject({edge:true,output:-.3,minus:0,clipped:false})
    expect(inverter({...p,vin:.1-1e-12},6)).toMatchObject({edge:false,clipped:false})
    expect(inverter({...p,vin:.1+1e-12},6)).toMatchObject({edge:false,clipped:true})
    const sweep={...i,vin:3}
    const k=invamp.moments(sweep,6).find(m=>m.key==='knee')!
    expect(inverter(sweep,k.t)).toMatchObject({vin:2,edge:true,output:-6,minus:0})
    expect(inverter(sweep,6)).toMatchObject({vin:3,clipped:true,minus:.75,output:-6,current:.225})
  })
  it('输入刻度、相邻可表示数和限幅时刻一致，不把终点的过驱合并成临界点',()=>{
    const p={vin:.3,rin:3,rf:1,limit:.1}
    const scale=invamp.spec.controls.find(c=>c.key==='vin')!
    expect(scale.crossing!(p)).toBe(.3)
    expect(inverter(p,6)).toMatchObject({knee:.3,edge:true,clipped:false})
    const justOver=inverter({...p,vin:.30000000000000004},6)
    expect(justOver).toMatchObject({edge:false,clipped:true,output:-.1})
    expect(justOver.minus).toBeGreaterThan(0)
    expect(justOver.stopAt).toBeLessThan(6)
    expect(inverter({...p,vin:.29999999999999993},6)).toMatchObject({edge:false,clipped:false})
    expect(inverter({...p,vin:.1,limit:.3,rin:1,rf:3},6).knee).toBe(.1)
  })
  it('限幅后仍满足两个电阻的电流守恒',()=>{
    for(const vin of [-4,-2,.6,2,3.5])for(const t of [0,1,3,5.7,6]){
      const a=inverter({...i,vin},t)
      expect((a.vin-a.minus)/a.rin).toBeCloseTo(a.current,12)
      expect((a.minus-a.output)/a.rf).toBeCloseTo(a.current,12)
      expect(Math.abs(a.output)).toBeLessThanOrEqual(a.limit)
      if(a.clipped)expect(Math.sign(a.minus)).toBe(Math.sign(a.vin))
    }
  })
})

describe('反相放大器的两侧硬限幅',()=>{
  const p={vin:1,rin:1,rf:5,limit:3,neg:2}
  it('正输入走负侧，反向走正侧，限幅以后的节点仍满足 KCL',()=>{
    expect(inverter(p,6)).toMatchObject({gain:-5,linear:-5,output:-2,minus:.5,current:.5,clipped:true})
    expect(inverter({...p,vin:-1},6)).toMatchObject({linear:5,output:3,minus:-1/3,current:-4/6,clipped:true})
    for(const neg of [2,7])for(const vin of [-2,-1,-.1,0,.5,1,2])for(const t of [0,1.5,2.4,3.6,5,6]){
      const a=inverter({...p,vin,neg},t)
      expect(a.output).toBeCloseTo(Math.min(3,Math.max(-neg,-5*vin*t/6)),12)
      expect((a.vin-a.minus)/a.rin).toBeCloseTo(a.current,12)
      expect((a.minus-a.output)/a.rf).toBeCloseTo(a.current,12)
    }
    expect(invamp.study.forecast!.scale({...p,neg:7}).min).toBeLessThan(-7)
    expect(invamp.study.forecast!.read(p,6)).toBe(-2)
    expect(invamp.spec.sample(p,6,true).metrics.at(-1)?.value).toBe('下限幅')
    expect(invamp.spec.sample({...p,vin:-1},6,false).metrics.at(-1)?.value).toBe('Upper clip')
  })
  it('两个拐点、各自关键帧与尺子的吸附点一致，仅严格越界离开虚地',()=>{
    for(const [vin,knee,time,out,inside,outside] of [
      [1,.4,2.4,-2,.39999999999999997,.4000000000000001],
      [-1,-.6,3.6,3,-.5999999999999999,-.6000000000000001],
    ] as const){
      const q={...p,vin}
      expect(invamp.spec.controls[0]!.crossing!(q)).toBe(knee)
      expect(invamp.moments(q,6).find(m=>m.key==='knee')?.t).toBe(time)
      expect(inverter(q,time)).toMatchObject({vin:knee,edge:true,output:out,clipped:false,minus:0})
      expect(inverter({...p,vin:knee},6)).toMatchObject({edge:true,clipped:false,minus:0})
      expect(inverter({...p,vin:inside},6)).toMatchObject({edge:false,clipped:false})
      expect(inverter({...p,vin:outside},6)).toMatchObject({edge:false,clipped:true,output:out})
    }
  })
  it('省略负侧与传零等价，旧无限幅与对称题不补零伏负限，单给负幅值报错',()=>{
    expect(invamp.spec.controls.map(c=>[c.key,c.initial])).toEqual([['vin',1],['rin',10],['rf',30],['limit',0],['neg',0]])
    for(const limit of [0,5])for(const vin of [2,-2]){
      const before={vin,rin:1,rf:5,limit},now={...before,neg:0}
      expect(inverter(now,6)).toEqual(inverter(before,6))
      expect(inverter(now,6).output).toBe(-Math.sign(vin)*(limit||10))
      expect(invamp.given!(now,true)).toBe(invamp.given!(before,true))
      expect(invamp.given!(now,true)).toContain(limit?'±5 V':'理想线性运放')
    }
    expect(invamp.given!(p,true)).toContain('−2 V 至 +3 V')
    expect(invamp.given!(p,false)).toContain('−2 V to +3 V')
    expect(invamp.constraints!({...p,limit:0})).toHaveLength(1)
    const invalid=invamp.spec.sample({...p,limit:0},6,true)
    expect(invalid.issue).toContain('正')
    expect(invalid.metrics.every(m=>m.value==='—')).toBe(true)
  })
})
