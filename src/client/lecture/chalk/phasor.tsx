import { useEffect, useState } from 'react'
import type { ChalkViewProps, Revise } from '../../../model/lecture/chalk/types.js'
import { mag, metric, pair, root2 } from '../../../model/lecture/chalk/phasor-complex.js'
import { type Edge, type Mode } from '../../../model/lecture/chalk/phasor-net.js'
import { branchAt, diagnosis, solve, type Point, type Solution } from '../../../model/lecture/chalk/phasor-solve.js'
import { amplitudeText, powerText, ratioName, transfer } from '../../../model/lecture/chalk/phasor-report.js'
import { preview } from '../../../model/lecture/chalk/phasor-revise.js'
import { blue, divider, hint, hot, ink, row, tab, widthOf, type Shared } from './phasor-ui.js'
import { Diagram } from './phasor-wires.js'
import { Sum } from './phasor-sum.js'
import { Power } from './phasor-power.js'
import { Waves, Estimate } from './phasor-wave.js'
import { FrequencyTrace } from './phasor-sweep.js'
import { Editor } from './phasor-edit.js'

function Details({point,d}:{point:Point;d:Shared}){
  const {n,active,zh}=d,z=pair(zh)
  const r=branchAt(n,point,active)
  const rel=transfer(n,point,active,zh)
  const ratio=active===n.source?ratioName(n,point,zh):undefined
  return <div style={{...divider,display:'grid',gap:4}} data-chalk-id={active.id}>
    <div style={{...row,justifyContent:'space-between'}}>
      <span style={hint}>{z('有效值 · 余弦参考','RMS · cosine reference')}</span>
      <b style={{fontWeight:550}}>{amplitudeText(r.v,r.i)}</b>
    </div>
    {ratio&&<div>{ratio}</div>}
    {rel&&<div>{rel}</div>}
    {active===n.source&&(active.peak||active.sine)&&<div style={hint}>
      {active.peak&&z('峰值除以 √2 得到有效值。','Divide the peak by √2 for RMS. ')}
      {active.sine&&z('正弦改写成余弦时，初相角减去 90°。','Subtract 90° when rewriting sine as cosine.')}
    </div>}
    <details>
      <summary style={{cursor:'pointer',...hint,color:blue}}>{z('峰值、功率与节点电压','Peaks, power and node voltages')}</summary>
      <div style={{display:'grid',gap:4,paddingTop:6}}>
        <div>{z('峰值','Peak')} · {metric(mag(r.v)*root2,'V')} · {metric(mag(r.i)*root2,'A')}</div>
        <div>{active===n.source?z('向外供电','Delivered'):z('吸收','Absorbed')} · {powerText(r)}</div>
        {point.test&&<div style={hint}>{z('这是单位测试源下的读数，实际功率还需要电源大小。',
          'These readings use a unit test source. Real power needs the actual excitation.')}</div>}
        <div style={hint}>{z('节点电压有效值','Node voltage RMS')} · {n.reference} = 0 V</div>
        <div style={row}>{Array.from(point.node,([id,v])=>id!==n.reference?<span key={id}>{id} · {metric(mag(v),'V')}</span>:null)}</div>
      </div>
    </details>
  </div>
}
function Instruments({d,point,mode}:{d:Shared;point:Point;mode:Mode}){
  const dual=mode!=='wave'&&d.w>=574
  const left=dual?Math.floor((d.w-24)*.49):d.w,right=dual?d.w-left-24:d.w
  const compact=mode!=='wave'&&!dual
  const r=branchAt(d.n,point,d.active)
  return <div style={{...divider,display:'grid',gridTemplateColumns:dual?`${left}px ${right}px`:'minmax(0,1fr)',gap:dual?24:0,alignItems:'center'}}>
    {mode==='sweep'&&<div><FrequencyTrace {...d} w={left}/></div>}
    {mode==='power'&&<div><Power {...d} w={left} r={r}/></div>}
    {mode==='sum'&&<div><Sum {...d} point={point} w={left}/></div>}
    <div style={compact?divider:undefined}><Waves {...d} w={right} r={r}/></div>
  </div>
}
export function View(props:ChalkViewProps){
  const {scene,zh,hidden}=props,z=pair(zh)
  const {ref,w}=widthOf(props.narrow)
  const [selected,choose]=useState<string>()
  const [display,setMode]=useState<Mode>()
  const [error,warn]=useState<string>()
  useEffect(()=>{choose(undefined);warn(undefined)},[scene.id,scene.focus?.join(' ')])
  useEffect(()=>{setMode(undefined)},[scene.id,scene.parts.find(p=>p.kind==='frequency')?.mode,!!props.edit])
  let s:Solution
  try{s=solve(scene)}catch(e){
    return <div role="alert">{e instanceof Error?e.message:z('请检查交流参数。','Check the AC inputs.')}</div>
  }
  const {net:n,state}=s
  const mode=display??n.mode
  const active=n.edges.find(p=>p.id===selected)??n.target
  function select(p:Edge){
    choose(p.id)
    props.pick?.(p.id)
  }
  function edit(delta:Omit<Revise,'type'|'target'>){
    try{
      const changed=solve(preview(scene,delta))
      if('problem' in changed.state&&changed.state.problem==='indeterminate'&&delta.at===undefined)
        return warn(diagnosis(changed.net,changed.state,zh))
      props.edit?.(delta)
      if(delta.focus?.[0])choose(delta.focus[0])
      warn(undefined)
    }catch(e){warn(e instanceof Error?e.message:z('请检查端点和参数。','Check terminals and parameters.'))}
  }
  const d:Shared={...props,edit:props.edit&&!hidden?edit:undefined,n,state,active,w,select}
  const modes=[['wave',z('看先后','Timing')],['sum',z('相量相加','Phasor sum')],['sweep',z('扫频','Sweep')],['power',z('功率','Power')]] as const
  return <div ref={ref} style={{width:'100%',maxWidth:'100%',boxSizing:'border-box',overflowX:'auto',minWidth:0,
    color:ink,fontSize:13,lineHeight:1.45,overflowWrap:'anywhere',fontVariantNumeric:'tabular-nums'}}>
    <div style={{...row,justifyContent:'space-between'}}>
      <b data-chalk-id={n.clock.id}>{n.clock.omega!==undefined?'ω = '+metric(Number(n.clock.omega),'rad/s',6):'f = '+metric(n.hz,'Hz',6)}</b>
      {!hidden&&<div style={{...row,gap:11}}>
        {modes.map(([key,name])=><button key={key} type="button" style={tab(mode===key)}
          aria-pressed={mode===key} onClick={()=>{if(d.edit){setMode(undefined);d.edit({set:[{id:n.clock.id,mode:key}]})}else setMode(key)}}>{name}</button>)}
      </div>}
    </div>
    <Diagram {...d}/>
    {(hidden?!props.asked:props.guess!==undefined)&&<div style={divider}><Estimate {...d}/></div>}
    {!hidden&&('problem' in state?<div style={divider}>
      <div role="status" style={{color:hot}}>{diagnosis(n,state,zh)}</div>
      <FrequencyTrace {...d}/>
    </div>:<>
      <Instruments d={d} point={state} mode={mode}/>
      <Details d={d} point={state}/>
    </>)}
    {d.edit&&<Editor d={d}/>}
    {!hidden&&error&&<div role="alert" style={{color:hot,marginTop:6}}>{error}</div>}
  </div>
}
