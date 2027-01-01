import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { View } from '../../src/client/lecture/chalk/matter.js'
import { check, conflict, engine, study } from '../../src/model/lecture/chalk/matter.js'
import { balance } from '../../src/model/lecture/chalk/matter-balance.js'
import { molecule } from '../../src/model/lecture/chalk/matter-molecule.js'
import { energy } from '../../src/model/lecture/chalk/matter-energy.js'
import { parseFormula } from '../../src/model/lecture/chalk/matter-formula.js'
import { resolved } from '../../src/model/lecture/chalk/matter-edit.js'
import type { Chalk, Inquiry, Part, Revise } from '../../src/model/lecture/chalk/types.js'

const ink=(...parts:Part[]):Chalk=>({type:'chalk',domain:'matter',id:'t',parts})
const ask=(text:string,previous?:Chalk):Inquiry=>({text,previous,zh:true,id:'u',context:''})
function update(old:Chalk,r:Revise):Chalk {
  expect(r.target).toBe(old.id)
  const parts=old.parts.filter(p=>!r.drop?.includes(p.id)).map(p=>({...p,...r.set?.find(s=>s.id===p.id)}))
  return {...old,parts:[...parts,...(r.add??[])],vars:r.vars??old.vars,at:r.at,focus:r.focus,guess:undefined}
}
function lecture(text:string,previous?:Chalk) {
  const q=ask(text,previous)
  const plan=engine.plan(q)
  expect(plan?.why,text).toBeUndefined()
  expect(plan?.steps.length,text).toBeGreaterThan(0)
  expect(plan!.steps.length).toBeLessThanOrEqual(5)
  let frame=previous
  const frames=plan!.steps.map((d,i)=>{
    expect(d.say).not.toMatch(/undefined|NaN|Infinity/)
    if(i||previous)expect(d.do.type).toBe('revise')
    frame=d.do.type==='chalk'?d.do:update(frame!,d.do)
    const source=resolved(frame)
    expect(check(source),text).toEqual([])
    const s=study(source,true)
    expect(source.at??0).toBeLessThanOrEqual(s.end??0)
    expect(s).toEqual(study(JSON.parse(JSON.stringify(source)) as Chalk,true))
    return frame
  })
  return {first:frames[0]!,last:frames.at(-1)!,frames}
}

describe('live matter board',()=>{
  it('conserves individual elements, hydrate waters, group factors and charges without rounding',()=>{
    expect(Object.fromEntries(parseFormula('Ca3(PO4)2').atoms)).toEqual({Ca:3,P:2,O:8})
    expect(Object.fromEntries(parseFormula('CuSO₄·5H₂O').atoms)).toEqual({Cu:1,S:1,O:9,H:10})
    expect(Object.fromEntries(parseFormula('K4[Fe(CN)6]').atoms)).toEqual({K:4,Fe:1,C:6,N:6})
    expect(parseFormula('NH4+').charge).toBe(1)
    expect(parseFormula('Fe3+').charge).toBe(3)
    expect(parseFormula('O₂⁻').charge).toBe(-1)
    expect(parseFormula('SO₄²⁻').charge).toBe(-2)
    expect(parseFormula('e^-').atoms.size).toBe(0)
    expect(parseFormula('Ag^+(aq)').text).toBe('Ag⁺(aq)')
    for(const bad of ['Fe(OH','HO0','Qq','O2-','SO42-','CH4)','Ca()2','3H2O','H1.5','H1000001'])expect(()=>parseFormula(bad)).toThrow()
    expect(()=>parseFormula('Fe^2+',3)).toThrow()
  })

  it('solves new equations exactly, and explains actual intermediate changes before the result',()=>{
    const basic=lecture('化学方程式怎么配平')
    expect(basic.first.example).toBe(true)
    expect(basic.frames).toHaveLength(5)
    expect(balance(basic.first).ratio).toEqual([4,3,2])
    expect(balance(basic.frames[2]!).expression).toBe('Al + 3O₂ → 2Al₂O₃')
    expect(balance(basic.last).balanced).toBe(true)
    for(const [text,ratio] of [
      ['配平 Ca(OH)2 + H3PO4 → Ca3(PO4)2 + H2O',[3,2,1,6]],
      ['Balance C₂H₆ + O₂ -> CO₂ + H₂O.',[2,7,4,6]],
      ['配平 CuSO₄·5H₂O → CuSO₄ + H₂O',[1,1,5]],
      ['N2 + H2 ⇌ NH3',[1,3,2]],
      ['Al → Al³⁺ + e⁻',[1,1,3]],
      ['Ag+(aq) + Cl-(aq) → AgCl(s)',[1,1,1]],
      ['氢气和氧气生成水怎么配平？',[2,1,2]],
      ['配平 \\(\\mathrm{C_2H_4} + O_2 \\rightarrow CO_2 + H_2O\\)',[1,3,2,2]],
    ] as const){
      const lesson=lecture(text)
      expect(lesson.first.example).not.toBe(true)
      expect(balance(lesson.first).ratio).toEqual(ratio)
      expect(balance(lesson.last).balanced).toBe(true)
    }
    expect(balance(lecture('N2 + H2 ⇌ NH3').last).arrow).toBe('⇌')
  })

  it('keeps the stated equation for verification and respects fixed coefficients',()=>{
    const q='2Fe + O2 → Fe2O3 是否已经配平？'
    const {first,last}=lecture(q)
    expect(last.parts).toEqual(first.parts)
    expect(balance(last).balanced).toBe(false)
    expect(balance(lecture('H2 + O2 → H2O，固定氧气为 3').last).expression).toBe('6H₂ + 3O₂ → 6H₂O')
    expect(engine.plan(ask('H2 + O2 → H2O，固定 H2O 系数为 3'))?.why).toMatch(/2/)
  })
  it('separates impossibility, charge deficit and underdetermination',()=>{
    const f=lecture('核对 Fe³⁺ → Fe²⁺ 电荷守恒吗？').last
    expect(balance(f).ratio).toBe('impossible')
    expect(balance(f).rows.map(x=>x.delta)).toEqual([0,-1])
    const fixed=lecture('左边加一个电子',f).last
    expect(balance(fixed).balanced).toBe(true)
    expect(balance(f).balanced).toBe(false)
    const free=lecture('C+O2→CO+CO2').last
    expect(balance(free).ratio).toBe('ambiguous')
    expect(study(free,true).prediction).toBeUndefined()
    expect(balance(lecture('配平 H2 → H2O').last).ratio).toBe('impossible')
  })
  it('uses the current picture for changes, including shared variables',()=>{
    const {last}=lecture('配平 H2 + O2 → H2O')
    const changed=lecture('把氧气的系数改成 3',last).last
    expect(balance(changed).expression).toBe('2H₂ + 3O₂ → 2H₂O')
    expect(balance(lecture('那氧原子够不够？',changed).last).selected?.delta).toBe(-4)
    const shared={...last,parts:last.parts.map(p=>p.formula==='O2'?{...p,n:'$v'}:p),vars:[{name:'v',value:1,min:1,max:8,step:1}]}
    const next=lecture('change O2 coefficient to 4',shared).last
    expect(next.parts[1]!.n).toBe('$v')
    expect(next.vars![0]!.value).toBe(4)
    expect(shared.vars[0]!.value).toBe(1)
    expect(engine.plan(ask('把氧气的系数改为 9',shared))?.why).toMatch(/变量/)
  })
  it('checks side and charge in a tutor drawing, but permits correct subsets and intermediate balancing',()=>{
    const q=ask('请配平 Fe^3+ + e^- → Fe^2+')
    const {first}=lecture(q.text)
    const f=first.parts[0]!
    expect(conflict(q,ink(f))).toBeUndefined()
    expect(conflict(q,ink({...f,formula:'Fe^2+'}))).toBeTruthy()
    expect(conflict(q,ink({...f,side:'right'}))).toBeTruthy()
    for(const s of lecture('配平 H2 + O2 → H2O').frames)expect(conflict(ask('配平 H2 + O2 → H2O'),s)).toBeUndefined()
    expect(conflict(ask('核对 H2 + O2 → H2O'),lecture('配平 H2 + O2 → H2O').last)).toBeTruthy()
  })
  it('counts explicit groups without inventing a reaction',()=>{
    const water=lecture('3 个 Ca(OH)₂ 里有几个氧原子？')
    expect(water.first.parts).toHaveLength(1)
    expect(balance(water.frames[1]!).selected?.left).toBe(6)
    expect(balance(lecture('CuSO4·5H2O 里有多少个氢原子？').frames[1]!).selected?.left).toBe(10)
    expect(engine.plan(ask('配平 H₂ + O₂ → ?'))?.why).toBeTruthy()
    expect(engine.plan(ask('配平 2 克 H2 + O2 → H2O'))?.why).toBeTruthy()
  })
  it('distinguishes isomers with the same formula and different neighbors',()=>{
    const m=molecule(lecture('C2H6O 的同分异构体').last)
    expect(m.components.map(c=>c.formula)).toEqual(['C₂H₆O','C₂H₆O'])
    expect(m.components.map(c=>c.electrons)).toEqual([20,20])
    expect(m.atoms.filter(a=>a.symbol==='O').map(o=>o.links.map(l=>m.indexed.get(l.to)!.symbol).sort())).toEqual([['C','H'],['C','C']])
    expect(m.missing).toEqual([])
    expect(conflict(ask('乙醇的结构简式'),lecture('二甲醚的结构简式').last)).toBeTruthy()
  })
  it('counts valence electrons with formal charge and recomputes after a bond edit',()=>{
    const ion=molecule(lecture('NH₄⁺ 的价电子').last)
    expect(ion.total).toBe(8)
    expect(ion.components[0]!.formula).toBe('NH₄⁺')
    const n=lecture('N₂ 三键').last
    expect(molecule(n).shared).toBe(6)
    const m=molecule(lecture('把三键改为双键',n).last)
    expect(m.shared).toBe(4)
    expect(m.missing).toHaveLength(2)
    const a:Part={id:'h',kind:'atom',symbol:'H'},b:Part={id:'bond',kind:'bond',from:'h',to:'o',order:2}
    expect(check(ink(a,b))).not.toEqual([])
    expect(check(ink(a,b,{id:'o',kind:'atom',symbol:'O'}))).not.toEqual([])
    expect(check(ink(a,{...b,to:'h'}))).not.toEqual([])
  })
  it('adds same-basis free energy changes exactly and cancels only matching amounts',()=>{
    const original=lecture('ATP 反应偶联').last
    const b=energy(original)
    expect(b.total).toBe(-16.7)
    expect(b.net.text).toBe('葡萄糖 + ATP → G6P + ADP')
    expect(b.net.cancelled).toEqual([{name:'Pᵢ',n:1},{name:'H₂O',n:1}])
    const reverse=energy(lecture('把第二步反过来',original).last)
    expect(reverse.total).toBe(44.3)
    expect(reverse.net.cancelled).toEqual([])
    const partial=energy(lecture('把第 1 步翻倍',original).last)
    expect(partial.net.left).toContainEqual({name:'Pᵢ',n:1})
    expect(energy(lecture('ΔG 分别为 +0.1、+0.2 和 -0.3 kJ/mol').last).total).toBe(0)
  })
  it('keeps named steps, units, explicit ATP counts and checks unknown input',()=>{
    const b=energy(lecture('A → B, ΔG=−12.5 kJ/mol; B → C, ΔG=+3200 J/mol').last)
    expect(b.net.text).toBe('A → C')
    expect(b.total).toBe(-9.3)
    const gly=energy(lecture('糖酵解 ATP 收支').last)
    expect(gly.rows.map(s=>s.delta)).toEqual([-2,4])
    expect(gly.total).toBe(2)
    expect(energy(lecture('ATP 消耗 3 个，产生 6 个').last).total).toBe(3)
    expect(engine.plan(ask('ΔG 分别为 1 和 3'))?.why).toBeTruthy()
    const g:Part={kind:'energy',from:'A',to:'B',dg:3,id:'g'}
    expect(check(ink(g,{...g,id:'f',basis:'standard'}))).not.toEqual([])
    expect(check(ink({...g,track:'ATP'}))).not.toEqual([])
    expect(check(ink({...g,dg:0.0000001}))).not.toEqual([])
  })
  it('shows only givens before a guess, including in accessible text',()=>{
    const markup=(scene:Chalk,hidden:boolean)=>renderToStaticMarkup(<View scene={scene} narrow zh hidden={hidden}/>)
    const b=lecture('配平 H2 + O2 → H2O')
    expect(markup(b.last,true)).not.toContain('计数')
    const atom=lecture('水的路易斯结构').last
    expect(markup(atom,true)).not.toContain('孤对')
    expect(markup(atom,false)).toContain('孤对')
    const e=lecture('ATP 反应偶联').last
    expect(markup(e,true)).not.toContain('16.7')
    expect(markup(e,false)).toContain('16.7')
    expect(markup(e,false)).toContain('data-chalk-id="atp"')
  })
  it('does not commandeer neighboring lessons or invent structures for unsupported inputs',()=>{
    for(const text of ['无向图 H-O-H 的遍历顺序','圆周运动','ATP 网球巡回赛','balance sheet','不要画图，只讲化学式'])expect(engine.score(ask(text))).toBe(0)
    for(const text of ['葡萄糖的路易斯结构','水的真实键角和分子结构','含有双键的未知烃结构简式'])expect(engine.plan(ask(text))?.why).toBeTruthy()
  })
})
