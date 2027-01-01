// @vitest-environment jsdom
import {renderToStaticMarkup} from 'react-dom/server'
import {expect,it} from 'vitest'
import {boardThrough} from '../../src/model/lecture/board-through.js'
import {elementsOf} from '../../src/model/lecture/elements.js'
import {instantAnswer} from '../../src/model/lecture/instant.js'
import {trialEdit} from '../../src/model/lecture/chalk/trial.js'
import {revise} from '../../src/model/lecture/chalk/state.js'
import {orderBeats} from '../../src/model/lecture/order.js'
import {editSummary,stateSummary} from '../../src/model/lecture/guide.js'
import type {LectureView,Segment,Step} from '../../src/model/lecture/types.js'
import type {Chalk} from '../../src/model/lecture/chalk/types.js'
import {resistance as r,supplyPart as v} from '../../src/model/lecture/chalk/circuit-values.js'
import {solve} from '../../src/model/lecture/chalk/circuit-solve.js'
import {foldBoard} from '../../src/client/lecture/fold.js'
import {answeredPicture} from '../../src/client/lecture/chalk/answered.js'
import {withholdResult,previewOf} from '../../src/client/lecture/chalk/withheld.js'
import {View} from '../../src/client/lecture/chalk/circuit.js'

const question='开关合上以后，12 欧那条支路的电流是……'
const answer='还是 2 A，一点没变'
const base:Chalk={type:'chalk',domain:'circuit',id:'net',parts:[
  v(24),{...r(12,'R1','P','0'),find:'current'},r(4,'R2','P','M'),r(8,'R3','M','0'),
  {id:'S1',kind:'switch',a:'M',b:'0',closed:false},
]}
function lesson(scene:Chalk,q:string,correct:string,reply?:string|null,instant='',moves:Step[]=[]) {
  const steps:Step[]=[{say:'看原来的接线。',do:scene},...moves,
    {say:q,do:{type:'ask',question:q,options:[correct,'变大','变小'],answer:correct}}]
  const s:Segment={id:'s',sessionId:'test',title:'电路',createdAt:'2026',v:1,kind:'lesson',seq:0,reply,steps}
  const beats=orderBeats(reply===undefined?[s]:[s,{...s,id:'result',seq:1,kind:'answer',anchor:'s:'+(steps.length-1),
    instant:true,steps:[{say:instant}]}],new Map(),new Set())
  return {beat:beats[0]!,after:answeredPicture(foldBoard(beats),1,beats)?.action}
}

it('keeps only the original wiring and givens before an ordinary switch question',()=>{
  const {beat,after}=lesson(base,question,answer)
  expect(after).toBeUndefined()
  const hidden=withholdResult(beat,base,undefined)
  expect(hidden).toBe(true)
  const html=renderToStaticMarkup(<View zh narrow scene={base} hidden={hidden} preview={previewOf(beat,base)}/>)
  expect(html).toContain('12 Ω')
  expect(html).toContain('24 V')
  expect(html).toContain('断开')
  expect(html).not.toMatch(/闭合|data-current|data-split|data-given|\d A\b|ΔV|2 A/)
  expect(withholdResult(lesson(base,'闭合 S1 后，流过 R2 的电流是多少？','6 A').beat,base,undefined)).toBe(true)
})

it('solves the same circuit at the answer for correct, wrong, and skipped responses',()=>{
  for(const reply of [answer,'变小','变大',null]){
    const {after}=lesson(base,question,answer,reply,'它还是 2 A。另一条支路从 2 A 涨到 6 A，电源送出 8 A。')
    expect(after?.focus).toEqual(['R1'])
    expect(after?.parts.at(-1)).toMatchObject({id:'S1',closed:true,a:'M',b:'0'})
    const net=solve(after!)
    expect(net.branch.get('R1')!.i).toBeCloseTo(2)
    expect(net.branch.get('R2')!.i).toBeCloseTo(6)
    expect(net.branch.get('R3')!.i).toBe(0)
    expect(net.branch.get('S1')!.i).toBeCloseTo(6)
    expect(net.branch.get('V1')!.i).toBeCloseTo(-8)
    const html=renderToStaticMarkup(<View zh narrow scene={after!} hidden={false}/>)
    expect(html).toContain('闭合')
    expect(html).toContain('<strong')
    expect(html).toContain('>R<sub>1</sub></strong>')
    expect(html).toContain('P → 地 · 2 A')
    expect(html).toContain('data-current="S1"')
    expect(html).not.toContain('data-current="R3"')
  }
  expect(base.parts.at(-1)?.closed).toBe(false)
  expect(solve(base).branch.get('R3')!.i).toBeCloseTo(2)
})

it('keeps the same narrow two-branch wiring in view when the switch closes',()=>{
  const after=lesson(base,question,answer,null).after!
  const draw=(scene:Chalk,hidden:boolean)=>{
    const d=document.createElement('div')
    d.innerHTML=renderToStaticMarkup(<View zh narrow scene={scene} hidden={hidden}/>)
    const svg=d.querySelector('svg')!
    expect(Number(svg.getAttribute('height'))/Number(svg.getAttribute('width'))*360).toBeLessThan(240)
    expect(svg.textContent).toContain('R1 · 12 Ω')
    expect(svg.textContent).toContain('R3 · 8 Ω')
    expect(svg.querySelector('[data-chalk-id=R1] text')!.getAttribute('font-size')).toBe('14')
    return Array.from(svg.querySelectorAll('g[data-chalk-id]'),part=>part.getAttribute('transform'))
  }
  expect(draw(base,true)).toEqual(draw(after,false))
})

it('selects the resistor asked for after a revision, in either switch direction',()=>{
  const change:Step={say:'电源调到 18 V。',do:{type:'revise',target:'net',set:[{id:'V1',value:18}]}}
  const {after}=lesson(base,'闭合 S1 后，R2 的电流会变成多少？','4.5 A',null,'4.5 安。',[change])
  expect(after?.focus).toEqual(['R2'])
  expect(solve(after!).net.target.id).toBe('R2')
  expect(solve(after!).branch.get('R2')!.i).toBeCloseTo(4.5)
  const opened=lesson(after!,'After opening the switch, what is the current in the 8 ohm resistor?','1.5 A',null).after
  expect(opened?.focus).toEqual(['R3'])
  expect(opened?.parts.at(-1)?.closed).toBe(false)
  expect(solve(opened!).branch.get('R3')!.i).toBeCloseTo(1.5)
})

it('does not toggle an ambiguous switch, repair a wrong answer or silently change the problem',()=>{
  for(const q of ['合上开关之前，12 欧支路电流是多少？','闭合 S1 前，12 欧的电流是多少？','闭合 S2 后，12 Ω 支路电流呢？',
    '开关合上后，R2（12 Ω）的电流呢？','合上开关，换成 12 欧后，支路电流呢？','合上开关后，哪条支路电流更大？',
    '开关闭合后，12 欧的电压是多少？','打开再闭合 S1，12 欧电流呢？'])
    expect(lesson(base,q,answer,null).after,q).toBeUndefined()
  expect(lesson(base,question,'变小',null).after).toBeUndefined()
  expect(lesson(base,question,'3 A',null).after).toBeUndefined()
  expect(lesson(base,question,answer,null,'它的电流是 3 安。').after).toBeUndefined()
  const duplicate={...base,parts:[...base.parts,r(12,'R4','0','P')]}
  expect(lesson(duplicate,question,answer,null).after).toBeUndefined()
  const extra={...base,parts:[...base.parts,{id:'S2',kind:'switch',a:'P',b:'M',closed:false}]}
  expect(lesson(extra,question,answer,null).after).toBeUndefined()
  const short={...base,parts:[...base.parts.slice(0,-1),{id:'S1',kind:'switch',a:'P',b:'0',closed:false}]}
  expect(lesson(short,question,answer,null).after).toBeUndefined()
})

it('keeps current hidden for source aliases and checks both readings of a switch transition',()=>{
  const q='闭合 S1 后，流过 R2 的电流是多少？'
  for(const kind of ['battery','voltage','v']){
    const source={...base,parts:base.parts.map(p=>p.id==='V1'?{...p,kind}:p.id==='R2'?{...p,kind:'r'}:p)}
    expect(withholdResult(lesson(source,q,'6 A').beat,source,undefined)).toBe(true)
    for(const reply of ['电流从 2 A 增大到 6 A。','由 2000 毫安升至 6 安。','It rises from 2 A to 6 A.']){
      const after=lesson(source,q,'6 A',null,reply).after!
      expect(after?.parts.at(-1)?.closed,reply).toBe(true)
      expect(solve(after).branch.get('R2')!.i).toBeCloseTo(6)
      const open=lesson(after,'断开 S1 后 R2 的电流多大？','2 A',null,'从 6 A 降到 2 A。').after
      expect(open?.parts.at(-1)?.closed).toBe(false)
    }
  }
  for(const reply of ['从 3 A 变到 6 A','从 2 A 变到 4 A','从 6 A 变到 2 A','从 2 A 降到 6 A','2 A 或 6 A'])
    expect(lesson(base,q,'6 A',null,reply).after,reply).toBeUndefined()
})

it('does not perform a negated operation, even if the branch would have the same current',()=>{
  for(const q of ['先别把开关合上，12 Ω 的电流是多少？','开关尚未闭合，R1 的电流是多少？',
    '不把 S1 闭合，R1 的电流呢？','暂时不要接通开关，12 欧电流呢？',
    "Don't close the switch. What is the current in R1?"])
    expect(lesson(base,q,answer,null).after,q).toBeUndefined()
  const closed=lesson(base,question,answer,null).after!
  expect(lesson(closed,'先别断开开关，R1 的电流多大？',answer,null).after).toBeUndefined()
})

it('uses the revealed branch when asking or editing there, without changing the question or the lesson',()=>{
  const ask=lesson(base,question,answer).beat.segment
  const a=ask.steps.at(-1)!.do
  if(a?.type!=='ask')throw Error('missing question')
  a.replies=['还是 2 A。','还是 2 A。','还是 2 A。','还是 2 A。']
  for(const reply of [answer,'变大',null]){
    const answered={...ask,reply}
    const instant=instantAnswer(answered,reply,1,'zh')!
    const frame={segmentId:instant.id,step:0}
    const later:Segment={...ask,id:'later',seq:2,steps:[{say:'接着看原图。',do:{type:'show',target:'net'}}]}
    const parts=[answered,instant,later]
    const saved=JSON.stringify(parts)
    const read=(segmentId:string,step=0)=>elementsOf(boardThrough(parts,{segmentId,step}),true).get('net') as Chalk
    const active=read(instant.id)
    const beats=orderBeats(parts,new Map(),new Set())
    const shown=answeredPicture(foldBoard(beats),1,beats)!.action
    expect(active).toEqual(shown)
    expect(solve(active).branch.get('R2')!.i).toBeCloseTo(6)
    expect(read(ask.id,1)).toEqual(base)
    expect(read(later.id)).toEqual(base)
    const trial={...shown,parts:shown.parts.map(p=>p.id==='R2'?{...p,value:6}:p)}
    const edit=trialEdit(shown,trial)!
    expect(edit.set).toEqual([{id:'R2',value:6}])
    const view:LectureView={lecture:{v:1,sessionId:'test',topic:'电路',locale:'zh',createdAt:'2026',cursor:frame},segments:parts}
    expect(stateSummary(view,'',false)).toContain('R2 · P → M · 4 Ω · ΔV 24 V · I 6 A')
    expect(editSummary(view,edit)).toContain('R2 · P → M · 6 Ω · ΔV 24 V · I 4 A')
    const changed=revise(active,edit)
    expect(changed.ok&&solve(changed.scene).branch.get('R2')!.i).toBeCloseTo(4)
    const follow:Segment={...instant,instant:false,id:'follow',seq:3,frame,anchor:instant.id+':0',
      steps:[{say:'只调这个电阻。',do:edit}]}
    const all=[...parts,follow]
    const item=foldBoard(orderBeats(all,new Map(),new Set()),all).find(g=>g.segmentId===follow.id)?.items[0]
    if(item?.kind!=='chalk')throw Error('missing borrowed drawing')
    expect(item.moves).toHaveLength(2)
    expect(item.moves[0]!.action.set).toContainEqual({id:'S1',closed:true})
    expect(item.moves[1]!.action).toEqual(edit)
    expect(JSON.stringify(parts)).toBe(saved)
  }
})
