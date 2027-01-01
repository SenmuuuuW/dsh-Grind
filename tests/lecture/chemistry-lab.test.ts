import { it,expect } from 'vitest'
import { tally,molecule,balance } from '../../src/model/lecture/labs/chemistry.js'
it('配平 · 原子数不随位置改变，系数同乘仍配平',()=>{
  const v=(hydrogen:number,oxygen:number,water:number,t=0)=>tally({hydrogen,oxygen,water},t)
  expect(v(1,1,1).missingO).toBe(-1)
  expect(v(2,1,2).ok).toBe(true)
  expect(v(4,2,4,5).ok).toBe(true)
  expect(v(1,3,4,2)).toMatchObject({h:2,o:6,missingH:6,missingO:-2})
  expect(v(1,3,4,4)).toMatchObject({h:2,o:6,missingH:6,missingO:-2})
})
it('键角 · 投影改变，三维点积和键长不变',()=>{
  for(const species of [0,1,2])for(const t of [0,90/28,5]){
    const m=molecule({species,azimuth:0},t)
    expect(m.alpha).toBeCloseTo([180,104.5,109.47122][species]!,4)
    for(let i=0;i<m.points.length;i++)for(let j=i;j<m.points.length;j++){
      const dot=m.points[i]!.reduce((z,d,k)=>z+d*m.points[j]![k]!,0)
      expect(dot).toBeCloseTo(i===j?1:Math.cos(m.alpha*Math.PI/180),9)
    }
  }
})
it('浓度扰动 · B 连续，A 跳变，总量守恒，终态两向速率非零',()=>{
  const f=(t:number)=>balance({add:.6,forward:.6,reverse:.4},t)
  expect(f(1).a-f(0).a).toBeCloseTo(.6)
  expect(f(1).b).toBeCloseTo(f(0).b)
  expect(f(1+Math.log(2)).b).toBeCloseTo(.78)
  expect(f(11).b).toBeCloseTo(.96,4)
  expect(f(11).kf).toBeCloseTo(f(11).kr,4)
  expect(f(11).kf).toBeGreaterThan(0)
  for(const t of [1,1.9,4,11])expect(f(t).a+f(t).b).toBeCloseTo(1.6)
})

import { pH,decaySpan,decay } from '../../src/model/lecture/labs/chemistry.js'
it('滴定 · 过当量点不相消，浓度交换的酸碱互补，电荷守恒',()=>{
  const p={initial:25,maxVolume:50,acid:.1,base:.1}
  expect(pH(p,0).ph).toBeCloseTo(1)
  expect(pH(p,3).ph).toBeCloseTo(7)
  for(const t of [0,2.9999999,3,3.0000001,6]){
    const v=pH(p,t)
    expect(v.hydrogen-v.oh).toBeCloseTo(v.extra/(25+v.dose),12)
    expect(v.hydrogen*v.oh/1e-14).toBeCloseTo(1)
  }
  expect(pH({...p,initial:50,maxVolume:25},6).ph+pH(p,6).ph).toBeCloseTo(14)
  expect(pH({...p,base:.01},0).tEq).toBeGreaterThan(6)
})
it('一级反应 · 连续两次减半，物质总量不变',()=>{
  const f=(t:number)=>decay({half:2,initial:1},t)
  expect(f(0).left).toBe(1);expect(f(4).left).toBe(.25)
  expect(f(9).left).toBeCloseTo(f(7).left/2)
  expect(f(2.1).left+f(2.1).made).toBeCloseTo(1)
})
it('按题给的 60 s 半衰期标时刻，保留原来的 12 s 示例。1 mol/L 强酸按理想模型核对',()=>{
  const p={half:60,initial:3}
  expect(decaySpan({half:2})).toBe(12)
  expect(decaySpan(p)).toBeGreaterThanOrEqual(120)
  expect(decay(p,60).left).toBe(1.5)
  expect(decay(p,120).left).toBe(.75)
  const v={initial:25,maxVolume:50,acid:1,base:1}
  expect(pH(v,0).ph).toBeCloseTo(0)
  expect(pH(v,3)).toMatchObject({ph:7,eq:25})
  expect(pH(v,6).ph).toBeCloseTo(14+Math.log10(1/3))
})
it('把盐酸滴进氢氧化钠：起点 13，当量点 7，再多一滴就掉到 3.90；没写方向的旧课照旧是碱滴进酸',()=>{
  const p={initial:20,maxVolume:40,acid:.1,base:.1,order:1}
  expect(pH(p,0)).toMatchObject({dose:0,eq:20,extra:-2})
  expect(pH(p,0).ph).toBeCloseTo(13)
  expect(pH(p,18/40*6).ph).toBeCloseTo(11.72,2)
  expect(pH(p,3)).toMatchObject({ph:7,extra:0})
  expect(pH(p,20.05/40*6).ph).toBeCloseTo(3.9,2)
  expect(pH({...p,order:0},0).ph).toBeCloseTo(1)
  expect(pH({initial:20,maxVolume:40,acid:.1,base:.1},0).ph).toBeCloseTo(1)
})
