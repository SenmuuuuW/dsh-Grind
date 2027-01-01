import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Chalk, Inquiry, Part } from '../../src/model/lecture/chalk/types.js'
import { engine, conflict } from '../../src/model/lecture/chalk/flow.js'
import { changeScene } from '../../src/model/lecture/chalk/flow-change.js'
import { schedule, snapshot } from '../../src/model/lecture/chalk/flow-sim.js'
import { View } from '../../src/client/lecture/chalk/flow.js'

const line='生产线 A→B→C，工时 2、5、1 秒，4 件同时到，瓶颈在哪里？'
const network='3 个 1000 B 的分组，经 8、4、16 Mb/s 三条链路，传播时延依次 2、3、1 ms，存储转发。'
function q(text:string,previous?:Chalk):Inquiry{return {text,id:'check',context:'',zh:true,previous}}
function lesson(text:string){
  const proposal=engine.plan(q(text)),first=proposal?.steps[0]?.do
  if(!proposal||first?.type!=='chalk')throw Error(proposal?.why??text)
  expect(engine.check(first)).toEqual([])
  const study=engine.study(first,true)
  let frame=first.at??0
  for(const step of proposal.steps.slice(1)){
    if(step.do.type!=='revise')throw Error('Wrong action')
    expect(step.do.target).toBe(first.id)
    expect(step.do.at!).toBeGreaterThanOrEqual(frame)
    expect(step.do.at!).toBeLessThanOrEqual(study.end!)
    frame=step.do.at!
  }
  return first
}
function follow(board:Chalk,text:string){
  const result=engine.plan(q(text,board)),step=result?.steps[0]
  if(step?.do.type!=='revise')throw Error(result?.why??text)
  expect(step.do.target).toBe(board.id)
  const {next,schedule:a}=changeScene(board,step.do)
  return {next:{...next,at:step.do.at},a,say:step.say,action:step.do}
}
function scene(...parts:Part[]):Chalk{return {type:'chalk',domain:'flow',id:'demo',parts}}
function station(id:string,service:number):Part{return {id,kind:'station',service}}
const batch:Part={id:'g',kind:'batch',count:1}
function times(board:Chalk){
  const a=schedule(board)
  return a.jobs.map(j=>a.timer.value(j.done))
}

describe('Flow · exact server events and transfers',()=>{
  it('separates one item, a bottleneck and the end of the batch',()=>{
    const b=lesson(line),a=schedule(b)
    expect(times(b)).toEqual([8,13,18,23])
    expect(a.heavy.map(h=>h.station.name)).toEqual(['B'])
    expect(a.timer.value(a.innerWait!.start-a.innerWait!.arrival)).toBe(3)
    expect(a.timer.value(a.maxWait.waiting)).toBe(15)
    expect(engine.study(b,true).prediction).toMatchObject({value:1,choices:['A','B','C','有并列']})
    const v=follow(b,'第6秒谁在排队？')
    expect(snapshot(v.a,v.next.at).waiting.map(i=>i.job.serial+1)).toEqual([2,3])
    expect(v.say).toContain('第 3 件')
    expect(follow(b,'谁等得最久？').say).toContain('15 s')
  })
  it('uses clock boundaries only for clocked stages and treats hold as occupied',()=>{
    const s=lesson('同步3级流水线，各级时间2、4、3ns。10个任务。'),a=schedule(s)
    expect(a.timer.value(a.last.done)).toBe(48)
    const slack=snapshot(a,a.frame(a.jobs[0]!.visits[0]!.ready))
    expect(slack.items[0]?.state).toBe('hold')
    expect(slack.waiting.length).toBe(9)
    expect(times(lesson('3级流水线，工时2、4、3ns，10个任务。')).at(-1)).toBe(45)
    expect(engine.plan(q('时钟周期改成 3 ns',s))?.why).toContain('最慢')
  })
  it('dispatches a merge by arrival and permits overtaking',()=>{
    const a=schedule(lesson('两批物品，甲批3件走A→B→D，乙批2件走A→C→D。工时 A=2s，B=3s，C=1s，D=2s。'))
    expect(a.jobs.map(j=>a.timer.value(j.done))).toEqual([7,10,14,12,16])
    expect(a.order.map(j=>j.index+1)).toEqual([1,2,4,3,5])
    expect(a.uniform).toBe(false)
    expect(a.paths.size).toBe(5)
    expect(a.batches.map(b=>b.route)).toEqual([['s1','s2','s4'],['s1','s3','s4']])
  })
  it('keeps ties exact at 0.1+0.2 = 0.3 and replays without double counting',()=>{
    const b=scene(station('x',.1),station('y',.2),station('z',.3),
      {...batch,id:'p',route:['x','y','z']},{...batch,id:'q',route:['z'],start:.3})
    const a=schedule(b)
    const visits=a.pools.get('z')!.visits
    expect(visits[0]?.arrival).toBe(visits[1]?.arrival)
    expect(visits.map(v=>v.job)).toEqual([0,1])
    expect(times(b)).toEqual([.6,.9])
    expect(times(scene(station('x',.1),station('y',.2),{...batch,route:['x','y','x']}))).toEqual([.4])
    const wire=schedule(lesson(network))
    for(const at of wire.timeline.keys()){
      const f=snapshot(wire,at)
      expect(f.future.length+f.active.length+f.waiting.length+f.moving.length+f.done.length).toBe(wire.jobs.length)
      for(const [id,pool] of f.occupied)expect(pool.active.length).toBeLessThanOrEqual(wire.indexed.get(id)!.capacity)
      expect(snapshot(wire,at).items.map(i=>i.state)).toEqual(f.items.map(i=>i.state))
    }
  })
  it('changes capacities, then splits just the last item without changing supply',()=>{
    const b=lesson(line),t=follow(b,'给 B 加一台机器')
    expect(times(t.next)).toEqual([8,10,13,15])
    const u=follow(t.next,'让最后一件跳过 B')
    expect(times(u.next)).toEqual([8,10,13,9])
    expect(u.a.jobs.at(-1)!.batch.route).toEqual(['s1','s3'])
    expect(u.a.jobs.map(j=>j.release)).toEqual(t.a.jobs.map(j=>j.release))
    expect(times(b)).toEqual([8,13,18,23])
    expect(follow(b,'改走 A→C→B').a.batches[0]?.route).toEqual(['s1','s3','s2'])
  })
  it('preserves shared controls and units after follow-up',()=>{
    const b=lesson(line)
    b.parts[1]!.service='$dt'
    b.vars=[{min:1,max:10,value:5,step:.25,name:'dt'}]
    const t=follow(b,'B 的工时改为 4000 ms')
    expect(t.action.vars?.[0]?.value).toBe(4)
    expect(t.action.set).toBeUndefined()
    expect(b.parts[1]!.service).toBe('$dt')
    expect(times(t.next).at(-1)).toBe(19)
    expect(engine.plan(q('B 的工时改成 12 秒',b))?.why).toContain('变量范围')
  })
  it('uses specified arrivals, station-to-station travel and parallel lanes',()=>{
    expect(times(lesson('单服务台先来先服务，每人用时 4 min，顾客在0、2、3分钟到。'))).toEqual([4,8,12])
    expect(times(lesson('FIFO排队，3 个窗口每个服务 80 秒，9个人同时到。'))).toEqual([80,80,80,160,160,160,240,240,240])
    expect(times(lesson('流水线 A、B、C 分别 1秒、2秒、3秒，前后两站之间各有 0.5 秒转运，一共 8 个任务')).at(-1)).toBe(28)
    const item=lesson('A、B两个工位，处理时间分别 1 分钟、90 秒，每隔30秒来一件，一共5件')
    expect(times(item).at(-1)).toBe(8.5)
    expect(schedule(scene(station('A',2),station('B',2),{...batch,count:4,interval:3})).supplyBound).toBe(true)
  })
  it('separates serialization from propagation and supports both byte and bit units',()=>{
    const b=lesson(network),a=schedule(b)
    expect(times(b)).toEqual([9.5,11.5,13.5])
    expect(a.firstTrip?.finish).toBe(a.jobs[1]?.visits[0]?.start)
    expect(a.firstTrip!.delivered).toBeGreaterThan(a.firstTrip!.finish)
    const faster=follow(b,'把第二跳速率改为16Mbps')
    expect(times(faster.next).at(-1)).toBe(10)
    expect(times(follow(faster.next,'每包换成1500B').next).at(-1)).toBe(12)
    expect(times(follow(b,'第二跳传播改成500μs').next).at(-1)).toBe(11)
    expect(times(lesson('1000 字节，链路速率 2 Mbps，传播距离 1000 km，速度 2×10^8m/s，单向传输时延？'))).toEqual([9])
    expect(times(lesson('传输速率1.5Mbps，包长3000bit，传输时延是多少？'))).toEqual([2])
    expect(times(lesson('4 packets of 1 KB through links at 2, 4 and 3 Mbps with propagation delays 1, 2 and 3 ms')).at(-1)).toBeCloseTo(80/3)
  })
  it('rejects impossible topology, missing propagation, inconsistent timing, omitted values and excess loads',()=>{
    for(const b of [scene(station('X',0),batch),scene(station('X',-2),batch),
      scene({id:'X',kind:'station',rate:1},{...batch,bytes:64}),scene(station('X',2),{...batch,count:129}),
      scene(station('X',2),{...batch,route:['Y']}),scene(station('X',2),{...batch,arrivals:[1,2]}),
      scene(station('X',3),{...batch,clock:2}),scene(station('X',1),batch,{id:'L',kind:'link',from:'X',to:'Y',delay:1})])
      expect(engine.check(b).length).toBeGreaterThan(0)
    for(const s of ['3个分组，2Mbps，传播2ms。','生产线3个工位共5件，分别2、3秒。',
      '3个分组，每包1000B，2条链路，第一条速率2Mbps，每段传播2ms。','传输3个分组，每包1kB，链路速率8Mbps，端到端耗时？'])
      expect(engine.plan(q(s))?.steps).toEqual([])
  })
  it('flags explicit contradictions while permitting a correct partial construction',()=>{
    const b=lesson(line),n=lesson(network)
    expect(conflict(q(line),b)).toBeUndefined()
    expect(conflict(q(line),scene({...station('a',2),name:'A'},batch))).toBeUndefined()
    expect(conflict(q(line),follow(b,'改走 A→C→B').next)).toContain('顺序')
    expect(conflict(q(line),follow(b,'B 的工时改为 4 秒').next)).toContain('工时')
    expect(conflict(q(network),follow(n,'每包换成1500B').next)).toContain('比特数')
    expect(conflict(q(network),follow(n,'把第二跳速率改为16Mbps').next)).toContain('速率')
    expect(conflict(q(network),follow(n,'第二跳传播改成500μs').next)).toContain('传播')
  })
  it('marks natural examples, does not misapply network or graph subjects, and hides outcomes before prediction',()=>{
    for(const s of ['数据流','流水线瓶颈','数据流的分支和汇合','分组交换','排队一般为什么会很久？'])expect(lesson(s).example).toBe(true)
    for(const s of ['链表的插入','有向图的 BFS','M/M/1排队','CPU 流水线冒险','信号与系统的卷积','TCP拥塞控制','生产线只讲定义'])expect(engine.score(q(s))).toBe(0)
    const scene=lesson(network)
    const markup=(hidden:boolean)=>renderToStaticMarkup(<View scene={scene} zh narrow hidden={hidden}/>)
    const before=markup(true)
    expect(before).not.toContain('13.5 ms')
    expect(before).not.toContain('class="fl-status"')
    expect(before).toContain('data-chalk-id="s1"')
    expect(markup(false)).toContain('class="fl-status"')
    expect(engine.study(JSON.parse(JSON.stringify(scene)) as Chalk,false)).toEqual(engine.study(scene,false))
  })
})
