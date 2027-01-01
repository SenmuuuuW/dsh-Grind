// @vitest-environment jsdom
import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {renderToStaticMarkup} from 'react-dom/server'
import {describe,it,expect} from 'vitest'
import {View} from '../../src/client/lecture/chalk/linear.js'
import {engine,conflict} from '../../src/model/lecture/chalk/linear.js'
import {create,frame,insert,swap,type Operation} from '../../src/model/lecture/chalk/linear-core.js'
import {lanes} from '../../src/model/lecture/labs/structures-linear.js'
import type {Chalk,Inquiry,Revise} from '../../src/model/lecture/chalk/types.js'

function patch(old:Chalk,d:Omit<Revise,'target'|'type'>):Chalk{
  const parts=old.parts.filter(p=>!d.drop?.includes(p.id)).map(p=>({...p,...d.set?.find(c=>c.id===p.id)}))
  const next={...old,parts:parts.concat(d.add??[]),at:d.at??old.at,focus:d.focus??old.focus,guess:undefined}
  expect(engine.check(next)).toEqual([])
  return next
}
const q=(text:string,previous?:Chalk,zh=true):Inquiry=>({text,previous,zh,id:'xs',context:''})
function plan(t:string,previous?:Chalk,zh=true){
  const input=q(t,previous,zh)
  expect(engine.score(input),t).toBeGreaterThan(1)
  const p=engine.plan(input)!
  expect(p?.why,t).toBeUndefined()
  expect(p?.steps.length).toBeGreaterThan(0)
  let s=previous
  return p.steps.map(({do:d})=>{
    if(d.type==='revise')expect(d.target).toBe(s?.id)
    s=d.type==='chalk'?d:patch(s!,d)
    expect(engine.check(s)).toEqual([])
    expect(conflict(input,s)).toBeUndefined()
    return s
  })
}
const end=(t:string,p?:Chalk,zh=true)=>plan(t,p,zh).at(-1)!
const outputs=(s:Chalk)=>frame(s).lanes.map(l=>l.result?.text)
function build(ops:Operation[]):Chalk{
  return {type:'chalk',id:'m',domain:'linear',parts:[{id:'l',kind:'lane',mode:'both'},...create(ops)]}
}
describe('a shared sequence of operations',()=>{
  it('reproduces every old five-element schedule including arrival identities',()=>{
    for(let after=1;after<=5;after++){
      const ops:Operation[]=Array.from({length:5},()=>({kind:'put',value:9}))
      ops.splice(after,0,{kind:'take'})
      for(let i=0;i<4;i++)ops.push({kind:'take'})
      const s=build(ops)
      const ids=(entries:{no:number}[])=>entries.map(e=>e.no-1)
      lanes({after}).forEach((old,at)=>{
        const [a,b]=frame({...s,at}).lanes
        expect([ids(a!.items),ids(b!.items),ids(a!.removed),ids(b!.removed)]).toEqual([old.stack,old.queue,old.popped,old.served])
      })
    }
  })
  it('separates a first example from the learner’s own mixed event sequence and never drains on peek',()=>{
    const demo=end('我刚学数据结构，栈和队列都是把东西先存起来，为什么取出来的顺序会不一样？')
    expect(demo.example).toBe(true)
    expect(outputs(demo)).toEqual(['C','A'])
    const steps=plan('那我依次放进去山竹、梨、柠檬，取走一个，再放进去西瓜，下一个各会取到什么？',demo)
    expect(steps.map(s=>s.at)).toEqual([3,4,5,6])
    expect(outputs(steps[1]!)).toEqual(['柠檬','山竹'])
    const final=steps.at(-1)!
    expect(outputs(final)).toEqual(['西瓜','梨'])
    expect(frame(final).lanes.map(l=>l.items.length)).toEqual([3,3])
    expect(outputs(end('再取走一个',final))).toEqual(['西瓜','梨'])
    expect(frame(end('回到第 2 步',final)).lanes[0]!.items.map(e=>e.text)).toEqual(['山竹','梨'])
  })
  it('handles suffix and prefix lists, repeated labels, names, English and numerical arguments',()=>{
    const s=end('把 7,8,7 依次入队，再出队两次')
    expect(outputs(s)).toEqual(['8'])
    expect(frame(s).lanes[0]!.items[0]!.no).toBe(3)
    expect(outputs(end('将甲、乙、丙依次压栈，弹出1次，再压入丁，查看栈顶'))).toEqual(['丁'])
    expect(outputs(end('With a stack and queue, put in 11, 2 and 3, then take one out, put in 41, and peek.',undefined,false))).toEqual(['41','2'])
    expect(outputs(end('Queue: enqueue 21.5. Enqueue 18. Dequeue.',undefined,false))).toEqual(['21.5'])
    expect(frame(end('What is a queue?',undefined,false)).lanes[0]?.kind).toBe('queue')
    expect(outputs(end('栈与队列，先放入苹果、香蕉和梨，然后拿走一个'))).toEqual(['梨','苹果'])
    expect(outputs(end('栈和队列，输入1 2 3后先出一个，再放入4，分别取出谁？'))).toEqual(['4','2'])
    expect(outputs(end('Stack: push(04), push(-2.5), pop(), peek()',undefined,false))).toEqual(['04'])
    const same=end('栈和队列放入松、竹、松，取走一个')
    expect(outputs(same)).toEqual(['松','松'])
    expect(engine.study(same,true).prediction?.value).toBe(1)
    expect(engine.study(same,true).caption).toContain('编号不同')
  })
  it('restores original objects after undo, inserts into the past and replays swaps',()=>{
    const initial=end('栈和队列放入 26、31、44，取出一个')
    const s=patch(initial,{at:1})
    const branch=patch(s,insert(s,[{kind:'put',value:'9'}]))
    expect(frame(branch).order.map(i=>i.text)).toEqual(['26','9'])
    expect(frame({...branch,at:5}).order.map(i=>i.text)).toEqual(['26','9','31','44'])
    const swapped=end('把第 1 个和第 3 个交换',initial)
    expect(outputs(swapped)).toEqual(['26','44'])
    expect(outputs(end('把第 1 个改成 80',initial))).toEqual(['44','80'])
    expect(outputs(initial)).toEqual(['44','26'])
    expect(swap(s,'op1','op2')).toBeUndefined()
  })
  it('represents empty containers and rejects malformed data, foreign topics and changed values',()=>{
    expect(frame(end('从空队列开始，出队一次')).lanes[0]!.items).toEqual([])
    expect(engine.study(end('从空栈开始，出栈一次'),true).prediction?.value).toBe(0)
    for(const t of ['技术栈怎么选','单调栈的性质','优先队列出队','深度优先搜索的栈','call stack'])expect(engine.score(q(t))).toBe(0)
    for(const t of ['栈容量为 3，放入 1、2、3、4','从空队列出队 92 次','栈中放入 10 个元素','栈入栈8，队列入队32'])expect(engine.plan(q(t))?.steps.length).toBe(0)
    for(const bad of [{kind:'put',value:NaN},{kind:'take',value:3},{kind:'put',value:''},{kind:'unknown'}]){
      const s=build([])
      s.parts.push({...bad,id:'bad'})
      expect(engine.check(s).length).toBeGreaterThan(0)
    }
    expect(conflict(q('栈和队列放入 2、3、4'),end('栈和队列放入 2、4、3'))).toBeTruthy()
  })
  it('keeps future arrival labels, extraction cues and feedback out of the hidden surface',()=>{
    const s=build([{kind:'put',value:'East'},{kind:'put',value:'West'},{kind:'take'},{kind:'put',value:'Secret'}])
    const scene={...s,at:3}
    for(const narrow of [false,true]){
      const before=renderToStaticMarkup(<View scene={scene} narrow={narrow} hidden zh={false}/>)
      expect(before).not.toContain('Secret')
      expect(before).not.toContain('data-cue="out"')
      expect(before).not.toContain('Remove')
      expect(before).toContain('East')
      expect(before).toContain('West')
      const html=renderToStaticMarkup(<View scene={scene} narrow={narrow} hidden={false} zh/>)
      expect(html).not.toContain('Secret')
      expect(html.match(/data-cue="out"/g)).toHaveLength(2)
      expect(engine.study(scene,true).facts.join(' ')).not.toContain('Secret')
    }
  })
  it('takes real input, accepts Enter, peeks, exchanges cards and handles empty take without mutation',()=>{
    Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true})
    const box=document.createElement('div')
    document.body.append(box)
    const root=createRoot(box)
    let scene=build([])
    const render=()=>root.render(<View scene={scene} edit={d=>{scene=patch(scene,d);render()}} narrow zh hidden={false}/>)
    const click=(sel:string)=>act(()=>{(box.querySelector(sel) as HTMLElement).click()})
    try{
      act(()=>render())
      click('.gl-edit button:nth-of-type(2)')
      expect(frame(scene).order).toHaveLength(0)
      const input=box.querySelector('input')!
      for(const s of ['amber','cyan']){
        act(()=>{
          Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,s)
          input.dispatchEvent(new Event('input',{bubbles:true}))
        })
        act(()=>{input.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}))})
      }
      click('.gl-edit button:nth-of-type(3)')
      expect(outputs(scene)).toEqual(['cyan','amber'])
      click('.gl-stack .gl-slot:first-child')
      click('.gl-stack .gl-slot:last-child')
      expect(outputs(scene)).toEqual(['amber','cyan'])
      expect(frame(scene).lanes[0]!.items).toHaveLength(2)
    }finally{act(()=>root.unmount());box.remove()}
  })
})
