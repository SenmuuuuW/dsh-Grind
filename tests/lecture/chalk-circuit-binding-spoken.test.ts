import { expect, it } from 'vitest'
import { conflict, engine } from '../../src/model/lecture/chalk/circuit.js'
import { planQuestion } from '../../src/model/lecture/chalk/prepare.js'
import { solve } from '../../src/model/lecture/chalk/circuit-solve.js'
import { resistance as r, supplyPart as v } from '../../src/model/lecture/chalk/circuit-values.js'
import type { Chalk, Part } from '../../src/model/lecture/chalk/types.js'

const inquiry = (text:string) => ({id:'read',text,context:'',zh:true})
const draw = (...parts:Part[]):Chalk => ({id:'board',type:'chalk',domain:'circuit',parts})
function from(text:string) {
  const proposal = planQuestion(inquiry(text))
  const scene = proposal.steps[0]?.do
  if (scene?.type!=='chalk' || scene.domain!=='circuit') throw Error(text+'\n'+(proposal.why??''))
  return scene
}

it('compares the actual common leg and branches, regardless of order on the board',()=>{
  const text = '21 伏的理想电源先接一个 3 欧的电阻，再接并联的 6 欧和 12 欧两个电阻，电流到了岔口是不是就各分一半啊？'
  const q = inquiry(text)
  const first = r(3,'R1','P','A'), a = r(6,'R2','A','0'), b = r(12,'R3','A','0')
  expect(conflict(q,draw(v(21),first,a,b))).toBeUndefined()
  expect(conflict(q,draw(v(21),b,first,{...a,a:'0',b:'A'}))).toBeUndefined()
  const solved = solve(from(text))
  expect(solved.branch.get('R1')!.i).toBeCloseTo(3)
  expect(solved.branch.get('R2')!.i).toBeCloseTo(2)
  expect(solved.branch.get('R3')!.i).toBeCloseTo(1)
  for (const wrong of [
    draw(v(21),{...first,b:'0'},{...a,a:'P'},{...b,a:'P'}),
    draw(v(21),{...first,b:'0'},{...a,a:'P',b:'A'},b),
    draw(v(21),first,{...a,b:'B'},{...b,a:'B'}),
    draw(v(21),{...first,value:6},{...a,value:3},b),
  ]) expect(conflict(q,wrong)).toMatch(/串并联/)
  expect(conflict(q,draw(v(21),first,a,{...b,value:12000}))).toMatch(/数值|单位/)
})

it('understands a downstream group, written either before or after the branch values',()=>{
  for(const [text,voltage,main,a,b] of [
    ['电池 16 V 先接一个 4 欧电阻，再接两条支路，分别是 8 欧和 8 欧。',16,4,8,8],
    ['9 V 的电源先接 2 Ω 的电阻，两条支路各有 1Ω 和 2Ω。',9,2,1,2],
    ['9 V 电源先接入 200 mΩ，后面两条支路各有 1 Ω、2 Ω。',9,.2,1,2],
    ['10V 正极先经过 1 kΩ，然后接一个 2 kΩ 和 3 kΩ 并联的组合。',10,1000,2000,3000],
    ['5V 电源先接 1Ω，接着接 3 和 6 欧两条并联支路，算 3 欧支路电流。',5,1,3,6],
    ['直流电源 15 V，先接一个 2Ω 的电阻，再接并联的 8Ω 和 4Ω。求 R3 支路电流。',15,2,8,4],
  ] as const){
    const q = inquiry(text), scene = from(text)
    const s = solve(scene)
    const total = voltage/(main+a*b/(a+b))
    expect(s.branch.get('R1')!.i,text).toBeCloseTo(total,10)
    expect(s.branch.get('R2')!.i,text).toBeCloseTo(total*b/(a+b),10)
    expect(s.branch.get('R3')!.i,text).toBeCloseTo(total*a/(a+b),10)
    expect(conflict(q,draw(v(voltage),r(main,'R1','P','X'),r(b,'rB','X','0'),r(a,'rA','X','0')))).toBeUndefined()
  }
})

it('binds explicit references by name, distinguishes parallel-first and can handle three branches',()=>{
  const scene = from('电源 14 V，R2=8 Ω，R1=4 Ω，R3=2 Ω。先接 R3，再接并联的 R1 和 R2。')
  expect(solve(scene).branch.get('R3')!.i).toBeCloseTo(3)
  const after = from('12V 电源先接并联的 4Ω 和 12Ω，再接一个 3Ω 的电阻。')
  expect(solve(after).branch.get('R3')!.i).toBeCloseTo(2)
  const three = from('电池 7V 先接一只 2 Ω 电阻，再接三条支路，依次为 4 Ω、6 Ω 和 12 Ω。')
  expect(solve(three).branch.get('R1')!.i).toBeCloseTo(1.75)
})

it('does not infer a branch from an ungrouped list, and keeps the inverse topology distinct',()=>{
  for(const text of [
    '电源 9 V，先接 4Ω，再接 5Ω 和 6Ω。',
    '电源 9 V，先接 4Ω，再接三条并联支路，分别是 5Ω 和 6Ω。',
  ]) expect(engine.plan(inquiry(text))?.steps,text).toEqual([])
  const all = from('12V 电源上 2Ω、4Ω 和 6Ω 三只电阻都并联，求总电流。')
  expect(solve(all).branch.get('R1')!.i).toBeCloseTo(6)
  expect(solve(from('12V，先接一个2Ω，再接4Ω和6Ω，三个电阻全都并联。')).branch.get('R1')!.i).toBeCloseTo(6)
  const other = '12V 电源，2Ω 并联（4Ω 串联 6Ω），总电流是多少？'
  expect(solve(from(other)).branch.get('R1')!.i).toBeCloseTo(6)
  expect(conflict(inquiry(other),from('12 V 先接一只 2Ω 电阻，再接并联的 4 和 6Ω。'))).toMatch(/串并联/)
})

it('does not swap equally valued named loads across a junction',()=>{
  const q = inquiry('18V 电源，先接 R4=5Ω，再接并联的 R8=5Ω 和 R9=10Ω。')
  const correct = draw(v(18),r(5,'R4','P','N'),r(10,'R9','0','N'),r(5,'R8','N','0'))
  expect(conflict(q,correct)).toBeUndefined()
  const swapped = draw(v(18),r(5,'R8','P','N'),r(10,'R9','0','N'),r(5,'R4','N','0'))
  expect(conflict(q,swapped)).toMatch(/串并联/)
})

it('recognizes a resistor across a whole series path, even with no parallel pair of individual resistors',()=>{
  const q = inquiry('14V 电源，7Ω 并联（4Ω 串联 3Ω），总电流是多少？')
  const series = draw(v(14),r(7,'R1','P','N'),r(4,'R2','N','X'),r(3,'R3','X','0'))
  expect(conflict(q,series)).toMatch(/串并联/)
  const intended = draw(v(14),r(7,'R1','P','0'),r(4,'R2','P','N'),r(3,'R3','N','0'))
  expect(conflict(q,intended)).toBeUndefined()
  expect(conflict(q,draw(v(14),r(7,'R1','P','0')))).toBeUndefined()
  expect(conflict(q,draw(v(14),r(4,'R2','P','0'),r(7,'R1','P','N'),r(3,'R3','N','0')))).toMatch(/串并联/)
})
