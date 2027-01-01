import { useState } from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { schedule, snapshot, type Schedule } from '../../../model/lecture/chalk/flow-sim.js'
import { changeScene, type Patch } from '../../../model/lecture/chalk/flow-change.js'
import { symptom } from '../../../model/lecture/chalk/flow-input.js'
import { batchName, item, namedRoute, released, shipment, tag } from '../../../model/lecture/chalk/flow-report.js'
import { FlowMap } from './flow-map.js'
import { Editor, editStyle } from './flow-edit.js'
import { Timeline } from './flow-time.js'
import { accent, skin, useWidth, type Props } from './flow-shared.js'

function Details({a,f,zh,selected,choose,edit}:Props) {
  const show=a.timer.withUnit
  const active=a.jobs[selected]!,at=f.items[selected]!,v=at.visit
  const label=item(a,active,zh)
  const data=v&&a.indexed.get(v.station)!
  const name=data?.name??''
  const report=at.state==='future'?(zh?'还没到，预计 ':'Arrives at ')+show(active.release)
    :at.state==='complete'?(zh?'完成 ':'finished ')+show(active.done)+(zh?' · 累计等待 ':' · total wait ')+show(active.waiting)
    :at.state==='moving'?(zh?'离开 '+name+'，在途 ':'left '+name+', traveling ')+show(f.time-v!.finish)
    :at.state==='hold'?(zh?name+' 已做完，等交接':name+' ready, waiting for clock')
    :at.state==='queue'?(zh?'在 '+name+' 已等 ':'waiting at '+name+' for ')+show(f.time-v!.arrival)
    :data?.rate!==undefined?active.batch.bits+' bit ÷ '+data.rate+' Mb/s = '+show(v!.ready-v!.start)
      :(zh?'在 '+name+' 处理，开始于 ':'processing at '+name+' since ')+show(v!.start)
  return <>
    {f.done.length>0&&<div className="fl-deliveries">
      <small>{zh?'到达终点':'Finished'}</small>
      {f.done.map(j=><button type="button" key={j.index} aria-pressed={edit&&j===active}
        data-chalk-id={j.batch.id} aria-label={item(a,j,zh)+' · '+show(j.done)} onClick={()=>choose(j.index)}>
        <b style={{color:accent(j.batch.order)}}>{tag(a,j)}</b>{' · '+show(j.done)}
      </button>)}
    </div>}
    {!f.done.length&&edit&&a.jobs.length>1&&<div className="fl-deliveries">
      <small>{zh?'跟着看':'Follow'}</small>
      {a.jobs.map(j=><button type="button" key={j.index} aria-pressed={j===active} aria-label={item(a,j,zh)}
        data-chalk-id={j.batch.id} onClick={()=>choose(j.index)}>{tag(a,j)}</button>)}
    </div>}
    <div className="fl-visit"><b>{label}</b> · {report}</div>
  </>
}
function Board({a,original}:{a:Schedule;original:ChalkViewProps}) {
  const {scene,zh,pick,hidden}=original
  const edit=hidden?undefined:original.edit
  const {host,width}=useWidth(original.narrow)
  const [selectedJob,setJob]=useState<number>()
  const [selectedStation,changeStation]=useState<string>()
  const [selectedBatch,changeBatch]=useState<string>()
  const [tab,changeTab]=useState(0)
  const [warning,report]=useState('')
  const f=snapshot(a,Math.min(a.end,Math.max(0,scene.at??a.end)))
  const station=a.indexed.get(selectedStation??'')?.id??a.stations.find(s=>scene.focus?.includes(s.id))?.id??a.stations[0]!.id
  const batch=a.batches.find(g=>g.id===selectedBatch)?.id??a.batches[0]!.id
  const attention=f.queue&&f.queue.visit!.step>0?f.queue:f.traveled??f.active.find(i=>i.state==='hold')??f.queue
  const selected=a.jobs[selectedJob??-1]?.index??attention?.job.index??(f.at===a.end?a.maxWait.index:a.first.index)
  function setStation(id:string){
    changeStation(id);changeTab(0);report('');pick?.(id)
    const state=f.occupied.get(id)
    const focus=state?.waiting[0]??state?.active[0]
    if(focus)setJob(focus.job.index)
  }
  function setBatch(id:string){
    changeBatch(id);report('');pick?.(id)
    const first=a.jobs.find(j=>j.batch.id===id)
    if(first)setJob(first.index)
    if(tab!==2)changeTab(1)
  }
  function choose(n:number){
    setJob(n)
    const g=a.jobs[n]!.batch
    changeBatch(g.id)
    pick?.(g.id)
  }
  const apply=(patch:Patch,frame:'end'|'now'='end')=>{
    if(!edit)return
    try{
      if(frame==='now'){edit(patch);return}
      const next=changeScene(scene,patch).schedule
      report('')
      edit({...patch,at:next.end})
    }catch(error){report(symptom(error))}
  }
  const p:Props={...original,edit,a,f,width,station,batch,selected,setStation,setBatch,choose,apply}
  const multiple=a.batches.length>1
  const assumptions=a.network?(zh?'收齐才转发，传播不占用发送器。':'Store the full packet. Propagation does not occupy the transmitter.')
    :a.cycle?(zh?'统一时钟，每级在边沿交接。':'Clocked handoff at stage boundaries.')
      :(zh?'各站独立，做完就交接。':'Independent stations. Handoff after processing.')
  const ties=zh?'先到先服务，同时到按批次和编号。':'FIFO. Break ties by batch, then item.'
  return <div ref={host} className="dt2-flow">
    <style>{skin+(edit?editStyle:'')}</style>
    <div className="fl-orders">
      {a.batches.map(g=><button type="button" key={g.id} onClick={()=>setBatch(g.id)}
        data-chalk-id={g.id} aria-pressed={!!edit&&multiple&&g.id===batch}>
        {multiple&&<b style={{color:accent(g.order)}}>{String.fromCharCode(65+g.order)} · {batchName(g,zh)}</b>}
        <span>{shipment(g,zh)} · {released(g,zh)}</span>
        {multiple&&<span className="fl-route">{namedRoute(a,g)}</span>}
      </button>)}
      {a.stations.filter(s=>s.distance!==undefined).map(s=><div key={s.id} className="fl-note">{s.name} · {s.distance} m · {s.speed} m/s</div>)}
    </div>
    <FlowMap {...p}/>
    {!hidden&&<>
      <div className="fl-status">
        {f.future.length>0&&<span>{zh?'未到':'Future'} <b>{f.future.length}</b></span>}
        <span>{zh?'等候':'Waiting'} <b>{f.waiting.length}</b></span>
        <span>{zh?'占用工位':'In station'} <b>{f.active.length}</b></span>
        {(a.network||[...a.paths.values()].some(path=>path.lag!==0n))&&<span>{zh?'在途':'Transit'} <b>{f.moving.length}</b></span>}
        <span>{zh?'完成':'Done'} <b className="fl-done">{f.done.length}/{a.jobs.length}</b></span>
      </div>
      <Timeline {...p}/>
      <Details {...p}/>
    </>}
    <div className="fl-note">{assumptions}{' '}{ties}</div>
    {edit&&<Editor p={p} tab={tab} changeTab={changeTab} report={report}/>}
    {edit&&warning&&<div role="status" className="fl-error">{warning}</div>}
  </div>
}
export function View(props:ChalkViewProps) {
  let a:Schedule
  try{a=schedule(props.scene)}
  catch(err){return <div role="status">{props.hidden?(props.zh?'请核对条件。':'Check the conditions.'):symptom(err)}</div>}
  return <Board key={props.scene.id} a={a} original={props}/>
}
