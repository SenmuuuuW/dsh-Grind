import { useEffect, useRef, useState } from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { Line } from '../../ui/words.js'
import { num, say, solve, why } from '../../../model/lecture/chalk/incline-model.js'
import { force, geometry, inputLine, phase, speed } from '../../../model/lecture/chalk/incline-report.js'
import { Drawing, blue, hot, ink, type Data } from './incline-drawing.js'
import { Forces, Velocity, apart, hint } from './incline-read.js'
import { Editor } from './incline-editor.js'

function Notes({d}:{d:Data}){
  const {ramp:r,zh,stage,x}=d,z=say(zh)
  const [open,show]=useState(false)
  const relation=stage==='up'?'a=-g(\\sin\\theta+\\mu_k\\cos\\theta)':
    stage==='down'?'a=g(\\mu_k\\cos\\theta-\\sin\\theta)': '\\tan\\theta\\leq\\mu_s'
  return <details style={{...hint,marginTop:8}} onToggle={e=>show(e.currentTarget.open)}>
    <summary style={{cursor:'pointer',color:blue}}>{z('看条件与计算','Conditions and equations')}</summary>
    {open&&<div style={{display:'grid',gap:5,paddingTop:7}}>
      <div>{z('固定长斜面，物体只滑不滚。只受重力、支持力和干摩擦，μs ≥ μk。沿坡向上为正。',
        'A sufficiently long fixed incline. Sliding without rolling, weight, contact and dry friction only. μs ≥ μk. Positive uphill.')}</div>
      <div data-chalk-id={r.plane.id}>{geometry(r)} · {inputLine(r,zh)}</div>
      <div>N · {z('支持力','Normal')} {force(r,r.cos)} · G · {z('重力','Weight')} {force(r,1)}</div>
      <div style={{overflowX:'auto',maxWidth:'100%',fontSize:14,color:ink}}>
        <Line text={r.m===undefined?'$N/m=g\\cos\\theta$':'$N=mg\\cos\\theta$'}/>
        <div>{stage!=='up'&&stage!=='down'&&z('保持静止需要 ','To remain at rest, ')}<Line text={'$'+relation+'$'}/></div>
      </div>
      {x!==undefined&&<div>{z('从出发点算起','From launch')} · x = {num(x)} m</div>}
      {d.stopDistance!==undefined&&r.state!=='rest'&&d.turn!==undefined&&
        <div>{z('滑到零速的路程','Path to rest')} · {num(d.stopDistance)} m</div>}
      {d.backTime!==undefined&&r.time===undefined&&<div>{z('从最高点滑回起点','From top to launch')} · {num(d.backTime)} s</div>}
      <div>{z('器材和速度箭头示意。力箭头按同一比例画。沿坡的那一支是 G 的分量，计算时只算一次。',
        'Block and velocity arrows are schematic. Forces share one scale. The arrow along the slope is part of G. Count it only once.')}</div>
    </div>}
  </details>
}
function Content({d}:{d:Data}){
  const {ramp:r,zh,hidden,stage,guess}=d,z=say(zh)
  const dual=d.width>=610
  const panel=dual?Math.floor(d.width*.54):d.width
  const hasNumbers=r.speed!==undefined&&r.g!==undefined&&r.kinetic!==undefined&&(d.stopTime!==undefined||r.time!==undefined)
  const g=r.g===undefined?z('保留 g','Symbolic g'):''
  const scale=r.m===undefined?z('每千克受力','Forces per kg'):''
  const units=[scale,g].filter(Boolean).join(' · ')
  const subtitle=hidden?inputLine(r,zh):[units,!hasNumbers||stage==='unknown'?z('分阶段示意','Stages only'):z('分段演示','By stage')].filter(Boolean).join(' · ')
  const result=stage==='unknown'?z('待判断','Undetermined'):speed(d,zh)
  if(hidden)return <div>
    <div style={apart}><b>{geometry(r)}</b><span>{r.state==='up'?z('起初向上','Starts uphill'):r.state==='down'?z('起初向下','Starts downhill'):z('从静止释放','From rest')}</span></div>
    <Drawing d={{...d,width:Math.min(480,d.width)}}/>
    <div style={hint}>{subtitle}</div>
  </div>
  const predicted=guess===0?z('保持静止','Stay put'):guess===1?z('沿坡下滑','Slide down'):z('还缺条件','Not enough data')
  return <>
    <div style={apart}>
      <strong style={{color:blue,fontSize:15,fontWeight:630}}>{phase(d,zh)}</strong>
      <span style={{fontWeight:530}}>{result}</span>
    </div>
    <div style={{...apart,...hint,marginTop:2}}>
      <span data-chalk-id={r.plane.id}>θ {r.plane.angle===undefined?'≈':'='} {num(r.angle)}°{r.approximate?z(' · 按题给三角比',' · given ratios'):''}</span>
      <span>{subtitle}</span>
    </div>
    {guess!==undefined&&<div style={{...hint,color:hot}}>{z('你的预测','Your prediction')} · {predicted}</div>}
    <div style={{display:'grid',gridTemplateColumns:dual?`${panel}px minmax(0,1fr)`:'minmax(0,1fr)',alignItems:'center',gap:dual?18:0}}>
      <Drawing d={{...d,width:panel}}/>
      <div style={{minWidth:0}}>
        <Forces d={{...d,width:dual?d.width-panel-18:d.width}}/>
        <Velocity d={{...d,width:dual?d.width-panel-18:d.width}}/>
      </div>
    </div>
    {d.t!==undefined&&d.turn===undefined&&r.time===undefined&&<div style={hint}>t = {num(d.t)} s</div>}
    {r.time!==undefined&&d.x!==undefined&&<div style={hint}>{z('沿坡位移','Displacement')} · x = {num(d.x)} m</div>}
    {stage==='unknown'&&<div style={hint}>{z('虚影只标零速位置，后面的行程还不能确定。','The ghost marks the stop. What follows is unknown.')}</div>}
    {r.block.returns!==undefined&&<div style={hint}>{z('沿用题给结果','Given outcome')} · {r.block.returns?z('会滑回','Slides back'):z('停住','Stays')}</div>}
    <Notes d={d}/>
    {d.change&&<Editor d={d}/>}
  </>
}
export function View(props:ChalkViewProps){
  const ref=useRef<HTMLDivElement>(null)
  const [w,set]=useState(props.narrow?310:540)
  useEffect(()=>{
    const box=ref.current
    if(!box)return
    const size=()=>{if(box.clientWidth)set(Math.max(172,Math.floor(box.clientWidth)))}
    size()
    if(typeof ResizeObserver==='undefined')return
    const observer=new ResizeObserver(size)
    observer.observe(box)
    return ()=>observer.disconnect()
  },[])
  let frame
  try{frame=solve(props.scene)}catch(e){return <div role="alert">{why(e)}</div>}
  const d:Data={...props,...frame,width:w,...props.edit&&!props.hidden?{change:props.edit}:{}}
  return <div ref={ref} style={{fontSize:14,lineHeight:1.5,color:ink,width:'100%',minWidth:0,maxWidth:'100%',
    boxSizing:'border-box',overflowWrap:'anywhere',fontVariantNumeric:'tabular-nums'}}>
    <Content d={d}/>
  </div>
}
