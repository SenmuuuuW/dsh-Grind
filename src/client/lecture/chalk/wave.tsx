import { useEffect, useState } from 'react'
import { Line } from '../../ui/words.js'
import { formula } from '../../../model/lecture/chalk/wave-formula.js'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { preview, sync, type Edit } from '../../../model/lecture/chalk/wave-edits.js'
import { read } from '../../../model/lecture/chalk/wave-field.js'
import { title } from '../../../model/lecture/chalk/wave-assign.js'
import { component, extremaOfMotion, movement } from '../../../model/lecture/chalk/wave-report.js'
import { sample, solve, type Frame } from '../../../model/lecture/chalk/wave-solve.js'
import { factor, freq, length, num, say, why, yValue } from '../../../model/lecture/chalk/wave-units.js'
import { apart, blue, ghost, hint, hot, ink, row, rule, styleOf, useWidth, type Shared } from './wave-ui.js'
import { Plot } from './wave-plot.js'
import { Beats, Phases } from './wave-phases.js'
import { Editor } from './wave-edit.js'
import { Asked } from './wave-asked.js'
import { Estimate } from './wave-guess.js'

function Key({d}:{d:Shared}){
  const {field:n,zh}=d,z=say(zh)
  const listed=n.sources.length>4?n.sources.filter(p=>p.id===n.selected.id):n.sources
  return <div style={{...row,marginTop:4}}>
    {listed.map(s=>{
      const i=n.sources.indexOf(s),st=styleOf(i)
      return <button key={s.id} style={{...ghost,...row,fontSize:13,gap:4,maxWidth:'100%',color:ink}}
        type="button" aria-pressed={s===n.selected} aria-label={component(s,n,zh)}
        data-chalk-id={s.id} onClick={()=>d.select(s.id)}>
        {n.sources.length>1&&<svg aria-hidden="true" width="20" height="10">
          <path d="M0 5H20" stroke={st.color} strokeDasharray={st.dash} strokeWidth={s===n.selected?2.5:1.8}/>
        </svg>}
        <span style={{fontWeight:s===n.selected?640:430}}>{s.id} {s.sign===1?'→':s.sign===-1?'←':''}</span>
        {!d.hidden&&<span style={hint}>{freq(s.hz)}{n.sources.length===1&&s.sign!==0?' · λ = '+length(s.wavelength):''}</span>}
      </button>
    })}
    {n.sources.length>4&&<select value={n.selected.id} aria-label={z('挑一列看','Select a component')}
      onChange={e=>d.select(e.target.value)} style={{font:'inherit',maxWidth:'100%',color:ink,background:'var(--chalk-paper)'}}>
      {n.sources.map(s=><option value={s.id} key={s.id}>{s.id}</option>)}
    </select>}
    {!d.hidden&&n.sources.length>1&&<span style={{...hint,color:blue}}>━━ {z('合成','Sum')}</span>}
    {!d.hidden&&d.pattern.kind==='standing'&&<span style={{...hint,color:blue}}>{z('驻波 Standing wave','Standing wave')}</span>}
    {n.unit==='relative'&&!n.local&&<span style={hint}>{z('纵轴取相对值','Relative scale')}</span>}
  </div>
}
function Details({d}:{d:Shared}){
  const {field:n,reading:r,zh}=d,z=say(zh)
  const [open,expand]=useState(false)
  const peaks=extremaOfMotion(d,zh)
  const probes=n.probes.filter(p=>p.id!==n.point.id)
  return <details style={{...hint,marginTop:8}} onToggle={e=>expand(e.currentTarget.open)}>
    <summary style={{color:blue,cursor:'pointer'}}>
      {z('各列的条件和读数','Sources and readings')}
    </summary>
    <div style={{display:'grid',gap:6,marginTop:7}}>
      <div>{n.local?z('这里只比较同一点的信号。未指定波速，无法推出空间分布。','One location only. Without a speed there is no spatial plot.'):
        z('一维线性叠加，不计衰减。图中横纵比例不同，时间按轴上的数读。','Linear waves in one dimension, without damping. Axis scales differ. Read time from the labels.')}</div>
      {open&&<div data-chalk-id={n.selected.id}>
        <div style={{color:ink,fontSize:14,maxWidth:'100%',overflowX:'auto',padding:'4px 0'}}>
          <Line text={formula(n.selected,n)}/>
        </div>
        <span>{z('波源 ','Source ')}{n.selected.id} · {n.local?'':'x / m · '}t / s · y / {n.unit==='relative'?z('相对值','relative'):n.unit}</span>
      </div>}
      {peaks&&<div>{peaks.speed} · {peaks.acceleration}</div>}
      {r.waves.map(c=><div key={c.source.id} data-chalk-id={c.source.id}>
        <button type="button" style={{...ghost,fontSize:12,textAlign:'start',minHeight:20,maxWidth:'100%',color:ink}}
          onClick={()=>d.select(c.source.id)}>{component(c.source,n,zh)}</button>
        <div>{z('此刻按正弦参考的相位','Phase now, sine reference')} {num(c.turn===-.5&&c.source.phase>0?180:c.turn*360)}° · y = {yValue(c.y,n.unit,zh)}</div>
      </div>)}
      {probes.map(t=><div key={t.id} data-chalk-id={t.id}>
        {t.id} · x = {length(t.x)} · y = {yValue(sample(n,t.x,r.t).y,n.unit,zh)}
      </div>)}
    </div>
  </details>
}
function Body({d}:{d:Shared}){
  const {field:n,reading:r,pattern:p,zh,w,guess}=d,z=say(zh)
  if(d.hidden&&d.asked)return <>{n.sources.length>1&&<Key d={d}/>}<Asked d={d}/></>
  if(d.hidden)return <Estimate d={d}/>
  const dual=w>=598,panel=dual?Math.floor((w-22)/2):w
  const left=dual?{...d,w:panel}:d
  const right=dual?{...d,w:w-22-panel}:d
  const sum=yValue(r.y,n.unit,zh)
  const label=n.unit==='relative'?z('此刻','Now'):n.sources.length>1?z('合位移','Sum'):z('位移','Displacement')
  const units=factor(n.unit)
  return <>
    <div style={apart}>
      <b style={{fontWeight:630,color:hot,fontSize:15}}>{label} · {sum}</b>
      {!n.local&&<span style={{fontSize:13}}>{r.rate===0?'':r.rate>0?'↑ ':'↓ '}{movement(n,r,zh)}</span>}
      {guess!==undefined&&<div style={hint}>◇ {z('预测 ','Guess ')}{yValue(guess*units,n.unit,zh)} · {z('相差 ','Off by ')}
        {yValue(Math.abs(guess*units-r.y),n.unit,zh)}</div>}
    </div>
    <Key d={d}/>
    <div style={{...rule,display:'grid',gridTemplateColumns:dual?'minmax(0,1fr) minmax(0,1fr)':'minmax(0,1fr)',
      gap:dual?22:0,marginTop:5,paddingTop:8}}>
      {n.local?<Phases d={left}/>:<Plot d={left} space/>}
      <div style={dual?undefined:rule}><Plot d={right} space={false}/></div>
    </div>
    {p.beats&&<Beats key={n.sources.map(v=>v.hz).join(',')} d={d}/>}
    <Details d={d}/>
    {d.edit&&<Editor d={d}/>}
  </>
}
export function View(props:ChalkViewProps){
  const {scene,zh,hidden,peer}=props
  const {ref,width}=useWidth(props.narrow)
  const [err,warn]=useState('')
  const [selected,highlight]=useState<string>()
  useEffect(()=>{warn('');highlight(undefined)},[scene.id,scene.focus?.join(' '),hidden,!!props.edit])
  let frame:Frame
  try{frame=solve(scene)}catch(e){return <div role="alert">{why(e)}</div>}
  const n=frame.field
  const active=n.sources.find(w=>w.id===selected)
  if(active)n.selected=active
  let extent=Math.max(n.bound,Math.abs(props.guess??0)*factor(n.unit))
  if(peer?.domain==='wave'&&!hidden){
    try{
      const other=read(peer)
      if((other.unit==='relative')===(n.unit==='relative'))extent=Math.max(extent,other.bound)
    }catch{ /* A missing peer never hides the valid scene. */ }
  }
  const edit=(delta:Edit)=>{
    try{
      const action=sync(scene,delta)
      const frameAfter=solve(preview(scene,action))
      if((action.add||action.drop)&&scene.title===title(frame,zh))action.title=title(frameAfter,zh)
      props.edit?.(action)
      warn('')
    }catch(e){warn(why(e))}
  }
  const select=(id:string)=>{
    highlight(id)
    props.pick?.(id)
    if(props.edit)edit({focus:[id,...n.point.id?[n.point.id]:[]]})
  }
  const d:Shared={...props,...frame,inspectId:selected??scene.focus?.[0],w:width,extent:extent||factor(n.unit),select,edit:props.edit&&!hidden?edit:undefined}
  return <div ref={ref} style={{color:ink,minWidth:0,maxWidth:'100%',boxSizing:'border-box',width:'100%',fontSize:13,
    overflowWrap:'anywhere',fontVariantNumeric:'tabular-nums',lineHeight:1.45}}>
    <Body d={d}/>
    {err&&!hidden&&<div role="alert" style={{color:hot,marginTop:6}}>{err}</div>}
    {!hidden&&n.sources.length>1&&n.local&&n.unit!=='relative'&&<span style={hint}>{zh?'仅看测点 · 无声':'Local signal · silent'}</span>}
  </div>
}
