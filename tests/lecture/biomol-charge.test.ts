import {expect,it} from 'vitest'
import {aminoAt,aminoFrame,aminoTypes,aminocharge,chargeAt} from '../../src/model/lecture/labs/biomol-amino.js'
import {bufferAt,bufferFrame,bufferpair,equivalent,initialPH,pairAt} from '../../src/model/lecture/labs/biomol-buffer.js'

it('甘氨酸两个解离点各是相邻两态等量，平均电荷与一个分子的电荷分开',()=>{
  const acid=aminoAt(0,2.34),base=aminoAt(0,9.60)
  expect(acid.forms[0]!.part).toEqual(acid.forms[1]!.part)
  expect(base.forms[1]!.part).toEqual(base.forms[2]!.part)
  expect(base.forms[0]!.part).toBeGreaterThan(0)
  expect(base.net).toBeCloseTo(-.5,6)
  expect(base.net).toBeGreaterThan(-.5)
  expect(base.forms.map(f=>f.charge)).toEqual([1,0,-1])
  const atPI=aminoAt(0,5.97)
  expect(atPI.net).toBe(0)
  expect(atPI).toMatchObject({amino:true,carboxyl:false,side:'H',charge:0})
  expect(atPI.forms[1]!.part).toBeCloseTo(.999531374,8)
  expect(atPI.forms[2]!.part).toBeCloseTo(atPI.forms[0]!.part,14)
  expect(aminoAt(0,7).net).toBeLessThan(0)
})

it.each([0,1,2])('完整电荷态归一、零点与停点来自同一组宏观 pKa · %d',amino=>{
  const type=aminoTypes[amino]!,p={amino,ph:14}
  expect(type.pi).toBeCloseTo([5.97,2.765,9.74][amino]!,5)
  expect(chargeAt(amino,type.pi-1e-7)).toBeGreaterThan(0)
  expect(chargeAt(amino,type.pi+1e-7)).toBeLessThan(0)
  const marks=aminocharge.moments(p,6)
  expect(aminoFrame(p,marks.find(m=>m.key==='pi')!.t).net).toBe(0)
  for(const [i,pk] of type.pk.entries()){
    const a=aminoFrame(p,marks.find(m=>m.key==='pk'+(i+1))!.t)
    expect(a.ph).toBe(pk)
    expect(a.tie).toBe(true)
    expect(a.forms[i]!.part).toBe(a.forms[i+1]!.part)
  }
  let prior=Infinity
  for(let i=0;i<=140;i++){
    const a=aminoAt(amino,i/10)
    expect(a.net).toBeLessThan(prior)
    expect(a.forms.reduce((s,f)=>s+f.part,0)).toBeCloseTo(1,13)
    expect(a.forms.reduce((s,f)=>s+f.charge*f.part,0)).toBeCloseTo(a.net,13)
    const side=a.side.includes('⁺')?1:a.side.includes('⁻')?-1:0
    expect(Number(a.amino)-Number(!a.carboxyl)+side).toBe(a.charge)
    prior=a.net
  }
})

it('侧链改变电荷符号与零电荷两侧的常数，pH 不限于手势刻度',()=>{
  expect(aminoAt(1,7)).toMatchObject({side:'CH₂–COO⁻',charge:-1,amino:true,carboxyl:false})
  expect(aminoAt(2,7)).toMatchObject({side:'(CH₂)₄–NH₃⁺',charge:1,amino:true,carboxyl:false})
  expect(aminoAt(2,9.2)).toMatchObject({side:'(CH₂)₄–NH₃⁺',charge:0,amino:false,carboxyl:false})
  expect(aminoFrame({amino:1,ph:3.6500001},6)).toMatchObject({ph:3.6500001,charge:-1,tie:false})
})

const buffer={pka:7,total:20,ratio:1,load:5}
it('相同比值不保证相同容量，同一扰动下两种浓度的偏移不同',()=>{
  const a=bufferAt(buffer,5),b=bufferAt({...buffer,total:100},5)
  expect(a.start).toBe(7)
  expect(a.start).toBe(b.start)
  expect(a.ph).toBeCloseTo(7.47709037,7)
  expect(b.ph).toBeCloseTo(7.08714947,7)
  expect(b.before.beta).toBeCloseTo(a.before.beta*5,11)
  expect(a.before.beta).toBeCloseTo(Math.LN10*20/4,12)
  expect(a.beta).toBeLessThan(a.before.beta)
  expect(a.base/a.ha).toBeCloseTo(10**(a.ph-7),12)
  expect(bufferAt(buffer,-5).change).toBeCloseTo(-a.change,13)
  expect(bufferFrame(buffer,3).q).toBe(2.5)
  expect(bufferAt(buffer,0).change).toBe(0)
  expect(bufferAt(buffer,1e-15).change).toBeGreaterThan(0)
})

it('名义 HA 耗尽后仍按水和弱酸平衡求解，微分容量与总电荷斜率一致',()=>{
  expect(bufferAt(buffer,10).ph).toBeCloseTo(9.65003053,7)
  expect(bufferAt(buffer,11).ha).toBeGreaterThan(0)
  for(const pka of [3,7,11])for(const total of [1,20,200])for(const ratio of [.1,1,10]){
    const p={pka,total,ratio,load:40}
    let prev=0
    for(const q of [-40,-5,0,.1,20,40]){
      const a=bufferAt(p,q),d=1e-5
      expect(a.ph).toBeGreaterThan(prev)
      prev=a.ph
      expect(a.ha+a.base).toBeCloseTo(total,11)
      expect(a.base-a.before.base+a.oh-a.before.oh-a.h+a.before.h).toBeCloseTo(q,10)
      expect(equivalent(p,a.ph)).toBeCloseTo(q,10)
      const slope=(equivalent(p,a.ph+d)-equivalent(p,a.ph-d))/(2*d)
      expect(slope/a.all).toBeCloseTo(1,7)
      expect(a.all).toBeGreaterThan(a.beta)
      expect(a.beta).toBeLessThanOrEqual(Math.LN10*total/4+1e-10)
    }
    expect(initialPH(p)).toBeCloseTo(pka+Math.log10(ratio),12)
    expect(pairAt(total,pka,pka).beta).toBeCloseTo(Math.LN10*total/4,11)
  }
})

it('题面在 pKa 附近时可精确停在共轭对等量处，区分硬件缓冲',()=>{
  const p={...buffer,ratio:.1,load:20}
  const eq=bufferpair.moments(p,6).find(r=>r.key==='equal')!
  const at=bufferFrame(p,eq.t)
  expect(at.ha).toEqual(at.base)
  expect(bufferpair.cue.test('缓冲容量为 1024 字节的数组')).toBe(false)
  expect(aminocharge.cue.test('能否从蛋白质分子量得出序列？')).toBe(false)
})
