import {it,expect} from 'vitest'
import {instantAnswer} from '../../src/model/lecture/instant.js'
import type {AskAction,Segment} from '../../src/model/lecture/types.js'
import {loadQuestion,loadAnswer,loadAtAnswer} from '../../src/model/lecture/chalk/circuit-answer-load.js'
import {solve} from '../../src/model/lecture/chalk/circuit-solve.js'
import {inspect,revise} from '../../src/model/lecture/chalk/state.js'
import type {Chalk} from '../../src/model/lecture/chalk/types.js'

const scene:Chalk={type:'chalk',domain:'circuit',id:'branch',title:'换之前',parts:[
  {kind:'battery',id:'V1',a:'P',b:'0',value:15},
  {kind:'r',id:'R1',a:'P',b:'0',value:10},
  {kind:'resistor',id:'R2',a:'0',b:'P',value:20,find:'current'},
]}
const question='把 20 欧那只换成 50 欧后，流过 10 欧支路的电流怎么变？'
const ask:AskAction={type:'ask',question,options:['变大','变小','不变'],answer:'不变',replies:[
  '不是变大。10 欧那只仍然是 $15 \\div 10 = 1.5$ 安。',
  '不是变小。总电流变小，但 10 欧那条仍然有 1.5 安。',
  '对。电流还是 1.5 安，换过后总电流从 2.25 安降到 1.8 安。',
  '不变。10 欧支路的电流是 1.5 安。'
]}
const original:Segment={v:1,id:'s1',kind:'lesson',createdAt:'',title:'',sessionId:'test',seq:1,
  steps:[{say:'',do:scene},{say:'',do:ask}]}

it('reveals the same verified one-resistor change for a correct choice, a distractor, a skip and a raised hand',()=>{
  const saved=JSON.stringify(original)
  expect(loadQuestion(scene,question)).toBe(true)
  expect(loadAnswer(scene,scene,ask,'')).toBeUndefined()
  for(const reply of [...ask.options!,null]){
    const parent={...original,reply}
    const instant=instantAnswer(parent,reply,2,'zh')!
    expect(loadAtAnswer([original],instant)).toBeUndefined()
    const answer=loadAnswer(scene,scene,ask,instant.steps.map(s=>s.say).join(' '))!
    const patch=loadAtAnswer([parent,instant],instant)!
    expect(answer?.focus).toEqual(['R1','V1'])
    expect(answer.title).not.toContain('之前')
    const shown=revise(scene,patch)
    expect(shown.ok&&shown.scene).toEqual(answer)
    const solved=solve(answer)
    expect(solved.net.target.id).toBe('R1')
    expect(solved.branch.get('R1')!.i).toBeCloseTo(1.5)
    expect(solved.branch.get('R2')!.i).toBeCloseTo(-.3)
    expect(solved.branch.get('V1')!.i).toBeCloseTo(-1.8)
    expect(loadAtAnswer([parent],{...instant,instant:false})).toBeUndefined()
  }
  expect(JSON.stringify(original)).toBe(saved)
  expect(solve(scene).branch.get('V1')!.i).toBeCloseTo(-2.25)
})

it('resolves the changed branch separately from the measured branch and checks the total against the new circuit',()=>{
  const show=(question:string,answer:string,text:string)=>loadAnswer(scene,scene,{type:'ask',question,answer},text)
  const total='把 R2 从 20 Ω 改为 50 Ω，干路电流呢？'
  expect(show(total,'变小','干路由 2.25 A 降到 1.8 A。')?.focus).toEqual(['V1','R1','R2'])
  expect(show(total,'变小','总电流从 2.25 降到 1.8 安。')?.focus).toEqual(['V1','R1','R2'])
  expect(show(total,'1.8 A','总电流 1.5 + 0.3 = 1.8 安。')?.focus).toEqual(['V1','R1','R2'])
  const changed='Replace R2 with a 50 ohm resistor. What is the current through R2?'
  expect(show(changed,'300 mA','It drops from 750 mA to 300 mA.')?.focus).toEqual(['R2','V1'])
  for(const text of ['总电流从 1.75 A 降到 1.8 A。','由 2.25 A 升到 1.8 A。','总电流从 2.75 降到 1.8 安。','总电流为 1.5 + 0.8 = 1.8 A。'])
    expect(show(total,'变小',text),text).toBeUndefined()
  for(const text of ['不变。原来 1.6 安，后来 1.5 安。','10 欧支路是 15 / 20 = 1.5 A。','不变，电源为 20 V。','不变。总电流变大。'])
    expect(show(question,'不变',text),text).toBeUndefined()
  expect(show(question,'变大','还是 1.5 安。')).toBeUndefined()
})

it('does not mutate an uncertain load, a linked pair, a different wiring or a different quantity',()=>{
  for(const q of ['先别把 20 Ω 换成 50 Ω，10 Ω 的电流呢？','把 19 Ω 换成 50 Ω，10 Ω 的电流呢？',
    'R1（20 欧）换成 50 欧，R1 的电流呢？','把 20 欧换成 50 欧，电流有多少？',
    '把 20 欧改为 50 欧，10 欧两端的电压呢？','把 20 欧换成 50 欧，再把 R1 改为 12 欧，R1 电流呢？'])
    expect(loadAnswer(scene,scene,{...ask,question:q},'不变。'),q).toBeUndefined()
  const other={kind:'r',id:'R3',a:'P',b:'0',value:20}
  const duplicate={...scene,parts:[...scene.parts,other]}
  expect(loadAnswer(duplicate,duplicate,ask,'不变。')).toBeUndefined()
  const linked={...duplicate,parts:duplicate.parts.map(p=>p.value===20?{...p,value:'$x'}:p),
    vars:[{name:'x',min:1,max:100,step:1,value:20}]}
  const bound=inspect(linked)
  expect(bound.ok&&loadAnswer(linked,bound.resolved,{...ask,question:'R2 改成 50 欧，R1 的电流呢？'},'不变。')).toBeUndefined()
  const series={...scene,parts:[scene.parts[0]!,{...scene.parts[1]!,b:'A'},{...scene.parts[2]!,b:'A'}]}
  expect(loadQuestion(series,question)).toBe(false)
  expect(loadAnswer(series,series,ask,'不变。')).toBeUndefined()
})
