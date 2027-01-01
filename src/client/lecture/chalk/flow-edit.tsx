import { useState } from 'react'
import { batchName } from '../../../model/lecture/chalk/flow-report.js'
import type { Batch } from '../../../model/lecture/chalk/flow-input.js'
import { edgeKey, symptom } from '../../../model/lecture/chalk/flow-input.js'
import { simple, reroute, splitLast, transferPatch } from '../../../model/lecture/chalk/flow-change.js'
import type { Props } from './flow-shared.js'

interface FieldProps {
  name:string;unit?:string;value:number;change:(n:number)=>void;zh:boolean
  whole?:boolean;zero?:boolean;max?:number
}
function Field({name,unit,value,change,whole,zero,max=1e12,zh}:FieldProps) {
  const [draft,text]=useState<string>()
  const valid=(n:number)=>Number.isFinite(n)&&(zero?n>=0:n>0)&&n<=max&&(!whole||Number.isInteger(n))
  const ok=draft===undefined||/^(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/.test(draft)&&valid(Number(draft))
  const shift=(s:number)=>Number((value+s*(whole?1:10**Math.min(0,Math.floor(Math.log10(value||1))))).toPrecision(12))
  function submit(n:number) {
    if(valid(n)){text(undefined);if(value!==n)change(n)}
  }
  function commit(){if(draft!==undefined&&ok)submit(Number(draft))}
  return <span className="fl-field">
    <span>{name}{unit?' · '+unit:''}</span>
    <span className="fl-line-input">
      <button type="button" disabled={!valid(shift(-1))} onClick={()=>submit(shift(-1))}
        aria-label={name+(zh?' 减少':' decrease')}>−</button>
      <input type="text" inputMode={whole?'numeric':'decimal'} value={draft??value} aria-label={name}
        aria-invalid={!ok} onChange={e=>text(e.currentTarget.value)} onFocus={e=>e.currentTarget.select()}
        onBlur={commit} onKeyDown={e=>{
          if(e.key==='ArrowLeft'||e.key==='ArrowRight')e.stopPropagation()
          if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();e.stopPropagation();submit(shift(e.key==='ArrowDown'?-1:1))}
          if(e.key==='Enter'){e.preventDefault();commit()}
          if(e.key==='Escape'){e.stopPropagation();text(undefined)}
        }}/>
      <button type="button" disabled={!valid(shift(1))} onClick={()=>submit(shift(1))}
        aria-label={name+(zh?' 增加':' increase')}>+</button>
    </span>
    {!ok&&<small role="status">{(zero?'≥ 0':'> 0')+' · ≤ '+max}{whole?(zh?' · 整数':' · integer'):''}</small>}
  </span>
}

function LoadEdit({p,g}:{p:Props;g:Batch}) {
  const {zh,apply}=p
  const [times,setTimes]=useState<string>()
  return <>
    {g.bits!==undefined&&<Field name={zh?'每包长度':'Packet size'} unit={g.bytes===undefined?'bit':'B'}
      value={g.bytes??g.bits} whole zh={zh} change={n=>apply(simple(g.id,g.bytes===undefined?{bits:n}:{bytes:n}))}/>}
    {g.times?<label className="fl-array">{(zh?'到达时刻':'Arrivals')+' · '+g.unit}
      <input type="text" value={times??g.times.join(', ')} onChange={e=>setTimes(e.currentTarget.value)}
        onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}} onBlur={()=>{
          if(times===undefined)return
          const arrivals=times.split(/[,，、\s]+/).filter(t=>!!t).map(Number)
          apply(simple(g.id,{arrivals,count:arrivals.length}))
          setTimes(undefined)
        }}/>
    </label>:<>
      <Field name={p.a.network?(zh?'包数':'Packets'):(zh?'件数':'Items')} value={g.count} whole max={128} zh={zh} change={n=>apply(simple(g.id,{count:n}))}/>
      <Field name={zh?'到达间隔':'Arrival gap'} value={g.interval} unit={g.unit} zero zh={zh} change={interval=>apply(simple(g.id,{interval}))}/>
      <Field name={zh?'首件到达':'First arrival'} value={g.start} unit={g.unit} zero zh={zh} change={start=>apply(simple(g.id,{start}))}/>
    </>}
    {g.cycle!==undefined&&<Field name={zh?'时钟周期':'Clock period'} value={p.a.timer.value(p.a.cycle!,g.unit)}
      unit={g.unit} zh={zh} change={clock=>apply(simple(g.id,{clock}))}/>}
  </>
}
function RouteEdit({p,g,report}:{p:Props;g:Batch;report:(msg:string)=>void}){
  const {a,zh,apply}=p
  const [cursor,select]=useState(Math.max(0,g.route.indexOf(p.station)))
  const [candidate,choose]=useState(a.stations[0]!.id)
  const [label,setLabel]=useState(''),[time,setTime]=useState('')
  const step=Math.min(cursor,g.route.length-1)
  const source=a.indexed.get(g.route[step]!)!,next=g.route[step+1]
  const transfer=next?a.links.get(edgeKey(source.id,next)):undefined
  const skip=g.route.filter((_,i)=>i!==step)
  const changing=(route:string[])=>apply(reroute(a,g.id,route))
  const insert=(id:string)=>[...g.route.slice(0,step+1),id,...g.route.slice(step+1)]
  function add(){
    let id='extra'
    while(p.scene.parts.some(x=>x.id===id))id+='_'
    apply({...reroute(a,g.id,insert(id)),add:[{kind:'station',id,name:label.trim(),service:Number(time),unit:a.unit}]})
  }
  return <div className="fl-route-editor">
    <span>{zh?'点选经过的站':'Choose a stop'}</span>
    <div>{g.route.map((id,i)=><span key={i}>{i?'→ ':''}
      <button type="button" aria-pressed={i===step} onClick={()=>select(i)}>{a.indexed.get(id)!.name}</button>
    </span>)}</div>
    <div>
      <select value={candidate} aria-label={zh?'目标站':'Target stop'} onChange={e=>choose(e.currentTarget.value)}>
        {a.stations.map(s=><option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      <button type="button" disabled={candidate===source.id} onClick={()=>changing(g.route.map((s,i)=>i===step?candidate:s))}>
        {zh?'换到这站':'Replace'}</button>
      <button type="button" onClick={()=>changing(insert(candidate))}>{zh?'接在后面':'Insert after'}</button>
      <button type="button" disabled={!skip.length} onClick={()=>changing(skip)}>{zh?'跳过':'Skip'}</button>
    </div>
    {g.count>1&&g.order===a.batches.length-1&&!a.cycle&&skip.length>0&&
      <button type="button" className="fl-btn" onClick={()=>{try{apply(splitLast(a,p.scene,g.id,skip))}catch(err){report(symptom(err))}}}>
        {zh?'只让最后一件跳过 '+source.name:'Only the final item skips '+source.name}
      </button>}
    {next&&!source.transit.n&&!a.cycle&&<Field name={source.name+' → '+a.indexed.get(next)!.name+(zh?' 转运':' transfer')}
      value={transfer?.delay??0} unit={transfer?.unit??a.unit} zh={zh} zero change={n=>apply(transferPatch(a,source.id,next,n))}/>}
    {!a.cycle&&<details><summary>{zh?'在后面加新工位':'Insert a new processing station'}</summary>
      <input type="text" aria-label={zh?'新工位名称':'New station name'} placeholder={zh?'新工位名称':'Name'}
        maxLength={40} value={label} onChange={e=>setLabel(e.currentTarget.value)}/>
      <input type="text" inputMode="decimal" aria-label={zh?'新工位处理时间':'New processing time'}
        placeholder={(zh?'工时':'Time')+' · '+a.unit} value={time} onChange={e=>setTime(e.currentTarget.value)}/>
      <button type="button" disabled={!label.trim()||!(Number(time)>0)} onClick={add}>{zh?'加入':'Add'}</button></details>}
    <small>{zh?'新连接不另加转运时间，原站的出站延时仍保留。':'New connections add no transfer delay. Existing station delays are retained.'}</small>
  </div>
}
export function Editor({p,tab,changeTab,report}:{p:Props;tab:number;changeTab:(n:number)=>void;report:(msg:string)=>void}) {
  const {a,zh,station,batch,apply,setStation,setBatch}=p
  const s=a.indexed.get(station)!,g=a.batches.find(x=>x.id===batch)!
  const tabs=zh?['工位','批次','路线']:['Stations','Batches','Routes']
  const stage=tab===0,options=stage?a.stations:a.batches
  return <div className="fl-editor" onInput={()=>report('')}>
    <div>
      {tabs.map((label,i)=><button type="button" key={label} aria-pressed={tab===i} onClick={()=>changeTab(i)}>{label}</button>)}
      {(stage||options.length>1)&&<select aria-label={stage?(zh?'选择工位':'Select station'):(zh?'选择批次':'Select batch')}
        value={stage?s.id:g.id} onChange={e=>stage?setStation(e.currentTarget.value):setBatch(e.currentTarget.value)}>
        {options.map(x=><option key={x.id} value={x.id}>{'count' in x?batchName(x,zh):x.name}</option>)}
      </select>}
    </div>
    <div key={(stage?s.id:g.id)+tab}>
      {stage?<>
        {s.rate!==undefined?<Field name={zh?'速率':'Bit rate'} unit="Mb/s" value={s.rate} zh={zh} change={rate=>apply(simple(s.id,{rate}))}/>
          :<Field name={zh?'每件用时':'Service'} unit={s.unit} value={s.service!} zh={zh} change={service=>apply(simple(s.id,{service}))}/>}
        {!a.cycle&&s.rate===undefined&&<Field name={zh?'并行数':'Servers'} whole value={s.capacity} max={12} zh={zh} change={capacity=>apply(simple(s.id,{capacity}))}/>}
        {s.distance!==undefined?<>
          <Field name={zh?'距离':'Distance'} unit="m" value={s.distance} zh={zh} zero change={distance=>apply(simple(s.id,{distance}))}/>
          <Field name={zh?'传播速度':'Speed'} unit="m/s" value={s.speed!} zh={zh} change={speed=>apply(simple(s.id,{speed}))}/>
        </>:s.delay!==undefined&&<Field name={s.rate?(zh?'传播时延':'Propagation'):(zh?'出站延时':'Exit delay')} zero
          unit={s.unit} value={s.delay} zh={zh} change={delay=>apply(simple(s.id,{delay}))}/>}
      </>:tab===1?<LoadEdit p={p} g={g}/>:<RouteEdit p={p} g={g} report={report}/>}
    </div>
  </div>
}
export const editStyle=`
.dt2-flow .fl-editor{border-top:1px solid var(--fl-line);padding:9px 0 4px;margin-top:9px;font-size:13px}
.dt2-flow .fl-editor>div,.dt2-flow .fl-route-editor,.dt2-flow .fl-route-editor>div{display:flex;align-items:center;justify-content:center;
 flex-wrap:wrap;gap:6px 10px;min-width:0;margin:0 0 6px}
.dt2-flow .fl-editor>div:first-child{gap:3px}
.dt2-flow .fl-editor button{color:var(--fl-blue)}
.dt2-flow .fl-editor input,.dt2-flow .fl-editor select{padding:4px;min-height:33px;border-radius:6px;background:var(--fl-paper);border:1px solid var(--fl-line)}
.dt2-flow .fl-editor select{max-width:125px}
.dt2-flow .fl-field{display:grid;gap:3px;text-align:center;font-size:13px;color:var(--fl-dim)}
.dt2-flow .fl-line-input{display:inline-grid;grid-template-columns:35px 70px 35px;
 align-items:center;background:var(--fl-wash);border-radius:7px;max-width:100%}
.dt2-flow .fl-line-input input{text-align:center;font-size:14px;color:var(--fl-ink)}
.dt2-flow .fl-line-input button{font-size:18px;color:var(--fl-blue)}
.dt2-flow .fl-route-editor{display:flex;flex-direction:column;max-width:100%;font-size:13px}
.dt2-flow .fl-route-editor details{text-align:center}
.dt2-flow .fl-route-editor summary{cursor:pointer;color:var(--fl-blue);padding:5px}
.dt2-flow .fl-route-editor input{width:115px;margin:2px}
.dt2-flow .fl-editor input[aria-invalid=true]{border-color:var(--fl-hot)}
.dt2-flow .fl-array{display:flex;flex-direction:column;text-align:center;font-size:13px}
`
