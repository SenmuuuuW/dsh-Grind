import {expect,it} from 'vitest'
import {planQuestion,whatIf} from '../../src/model/lecture/chalk/prepare.js'
import {changeOf,reconnectAt} from '../../src/model/lecture/chalk/circuit-change.js'
import {conflict} from '../../src/model/lecture/chalk/circuit.js'
import {revise} from '../../src/model/lecture/chalk/state.js'
import {read,solve} from '../../src/model/lecture/chalk/circuit-solve.js'

const ask=(text:string)=>({id:'line',zh:true,context:'',text})
it('分支前的电阻属于干路，题末再提一次阻值不增支路，改后追踪原件',()=>{
  for(const [v,r,a,b] of [[9,2,6,3],[20,10,15,30],[6,3,1,2]] as const){
    const q=ask(v+' V 电源正极先接 '+r+' Ω 电阻，之后分成 '+a+' Ω 和 '+b+' Ω 两条并联支路，然后回到负极。算 '+b+' Ω 那条支路的电流，应该用哪个电压？')
    const p=planQuestion(q)
    const scene=p.steps[0]?.do
    if(scene?.type!=='chalk')throw Error(p.why)
    expect(scene.parts).toHaveLength(4)
    const state=solve(scene)
    const parallel=a*b/(a+b)
    expect(state.net.target.id).toBe('R3')
    expect(state.branch.get('R3')?.i).toBeCloseTo(v/(r+parallel)*parallel/b)
    const next=whatIf(scene,'只把 '+a+' Ω 换成 '+b+' Ω，原来那条 '+b+' Ω 支路的电流变大还是变小，是多少？',true)
    if(!next.ok)throw Error(next.why)
    const measured=solve(next.state.resolved)
    expect(measured.net.target.id).toBe('R3')
    expect(measured.branch.get('R3')?.i).toBeCloseTo(v/(2*r+b))
    const swapped=scene.parts.map(k=>k.id==='R1'?{...k,value:b}:k.id==='R3'?{...k,value:r}:k)
    expect(conflict(q,{...scene,parts:swapped})).toMatch(/串并联/)
  }
})
it('支路数量不符、无法区分同值元件时不擅自给另一个电路',()=>{
  for(const text of ['9 V 先接 2 Ω，分成 3 Ω 和 4 Ω 三条并联支路。','12 V 电源接两只 8 Ω 电阻并联，求 8 Ω 那条支路的电流。']){
    const proposal=planQuestion(ask(text))
    expect(proposal.steps,text).toHaveLength(0)
  }
})

it('两个拓扑共用元件，量的始终是同一支。二次追问改值用新接线',()=>{
  for(const [from,to] of [['串联','并联'],['并联','串联']] as const){
    const q=ask('3 只电阻从'+from+'改成'+to+'，直流电源 18 V。R3=6 kΩ，R7=9 kΩ，R4=18 kΩ。干路电流相差多少？')
    const [a,b]=planQuestion(q).steps
    if(a?.do.type!=='chalk'||b?.do.type!=='revise')throw Error('missing reconnection')
    const earlier=solve(a.do)
    const changed=revise(a.do,b.do)
    if(!changed.ok)throw Error('invalid reconnection')
    expect(changed.resolved.parts.map(p=>p.id)).toEqual(a.do.parts.map(p=>p.id))
    const targets=[read(earlier),read(solve(changed.resolved))]
    expect(targets[from==='串联'?0:1]).toBeCloseTo(18/33000,10)
    expect(targets[from==='并联'?0:1]).toBeCloseTo(.006,10)
    expect(b.do.compare).toBe(true)
    if(to==='并联'){
      const next=whatIf(changed.scene,'只将 R3 换成 3 kΩ，R4 的电流也变了吗？',true)
      if(!next.ok)throw Error(next.why)
      const net=solve(next.state.resolved)
      expect(net.net.target.id).toBe('R4')
      expect(net.branch.get('R4')!.i).toBeCloseTo(.001,10)
      expect(net.branch.get('R3')!.i).toBeCloseTo(.006,10)
    }
  }
  for(const text of ['三个电阻从并联变为串联，给定 4 Ω、8 Ω 和 9 V。','两个电阻 1 Ω、4 Ω 从并联变成串联，干路电流如何变化？']){
    expect(planQuestion(ask(text)).steps).toEqual([])
  }
})

it('改接要等到接线真的变了，提到现在或预告下一步不算',()=>{
  const {steps}=planQuestion(ask('12 V 电源，8 Ω 和 4 Ω 先串联，再改成并联，干路电流怎样变化？'))
  const s=steps[0]?.do
  if(s?.type!=='chalk')throw Error('expected a circuit')
  for(const line of ['现在先沿唯一的路走。','这时两个电阻串联，电流是 1 A。','还没改接时，电流只有一条路。','接下来要改成并联。'])
    expect(reconnectAt(s,line,steps.slice(1)),line).toBeUndefined()
  expect(reconnectAt(s,'改接后，每条支路都直接接到电源两端。',steps.slice(1))).toEqual(steps[1]!.do)
  expect(changeOf('甲串联到并联部分')).toBeUndefined()
  expect(changeOf('switch from parallel to series')).toEqual({fromParallel:true})
})
