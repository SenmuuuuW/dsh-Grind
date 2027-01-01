import { useMemo, useState } from 'react'
import { metric, pair, same } from '../../../model/lecture/chalk/phasor-complex.js'
import { clockEdit } from '../../../model/lecture/chalk/phasor-revise.js'
import { fraction, frequencyAt, range, sweep, type Span } from '../../../model/lecture/chalk/phasor-trace.js'
import { blue, control, drag, hint, hot, ink, line, paper, row, slider, sub, type Shared } from './phasor-ui.js'

export function FrequencyTrace({n,active,zh,w,edit}:Shared){
  const z=pair(zh)
  const [fixed,hold]=useState<Span>()
  const span=fixed&&n.hz>=fixed[0]&&n.hz<=fixed[1]?fixed:range(n)
  const key=JSON.stringify([n.edges,n.source.id,active.id,n.hz,span])
  const chart=useMemo(()=>sweep(n,active,span),[key])
  const unit=chart.quantity
  const values=chart.points.flatMap(p=>p.value!==undefined?[p.value]:[])
  if(!values.length)return <div style={hint}>{z('这一段没有可确定的响应。请检查接线和频段。','No unique response in this range. Check the wiring and frequencies.')}</div>
  const max=Math.max(...values),min=Math.min(...values)
  const logY=min>0&&max/min>200
  const last=w-13,first=72,height=165,top=20,bottom=height-29
  const xx=(f:number)=>first+(last-first)*fraction(span,f)
  const y=(v:number)=>bottom-(bottom-top)*(logY?Math.log(v/min)/Math.log(max/min):v/(max||1))
  let path='',drawing=false
  for(const p of chart.points){
    if(p.value===undefined){drawing=false;continue}
    path+=(drawing?'L':'M')+xx(p.hz)+' '+y(p.value)
    drawing=true
  }
  const name=unit==='Ω'?z('输入阻抗大小','Input |Z|'):
    active===n.source?unit==='A'?z('总电流有效值','Load current RMS'):z('端电压有效值','Terminal voltage RMS'):
      active.id+(unit==='A'?z(' 电流有效值',' current RMS'):z(' 电压有效值',' voltage RMS'))
  const move=edit?(hz:number)=>{
    hold(span)
    edit(clockEdit(n,hz))
  }:undefined
  const seek=move?(v:number)=>{
    const f=frequencyAt(span,v)
    const marks=[...chart.marks].sort((a,b)=>Math.abs(xx(f)-xx(a))-Math.abs(xx(f)-xx(b)))
    const close=marks.find(m=>Math.abs(xx(f)-xx(m))<3.5)
    move(close??f)
  }:undefined
  const at=n.hz
  const marker=xx(at)
  const axis=logY?z('频率和幅值均用对数刻度','Logarithmic frequency and amplitude'):z('横轴是对数频率','Logarithmic frequency')
  const half=n.resonance?.band?.filter(f=>f>=span[0]&&f<=span[1])
  const f0=n.resonance?.hz??n.cutoff
  const showPeak=f0&&f0>=span[0]&&f0<=span[1]
  return <>
    <div style={{...row,justifyContent:'space-between'}}>
      <b>{name}</b>
      <span style={{fontWeight:600,color:blue}}>{chart.anchor===undefined?z('无有限读数','No finite value'):metric(chart.anchor,unit)}</span>
    </div>
    <svg width={w} height={height} style={{display:'block',fontFamily:'inherit'}}
      {...slider(name+' · '+metric(at,'Hz'),fraction(span,at)*100,0,100,seek?u=>seek(u/100):undefined)}>
      <path d={`M${first} ${top}V${bottom}H${last}`} stroke={line} strokeWidth="1.3" fill="none"/>
      <path d={`M${first} ${top}H${last}`} stroke={line} strokeDasharray="4 3"/>
      <g textAnchor="end" fill={sub} fontSize="12">
        <text x={first-6} y={top+4}>{metric(max,unit,3)}</text>
        {max!==0&&<text x={first-6} y={bottom+4}>{logY?metric(min,unit,3):'0'}</text>}
        <text x={first} y={height-7} textAnchor="start">{metric(span[0],'Hz',4)}</text>
        <text x={last} y={height-7}>{metric(span[1],'Hz',4)}</text>
      </g>
      {showPeak&&<g>
        <path stroke={sub} strokeDasharray="3 3" d={`M${xx(f0)} ${top}V${bottom}`}/>
        <text x={Math.max(first+8,Math.min(last-5,xx(f0)))} y="12" textAnchor="middle" fill={sub} fontSize="12">{n.cutoff?'fc':'f₀'}</text>
      </g>}
      {half?.map(f=><path key={f} d={`M${xx(f)} ${top}V${bottom}`} stroke={line} strokeDasharray="3 3"/>)}
      <path d={path} fill="none" stroke={blue} strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"/>
      <path d={`M${marker} ${top-4}V${bottom+3}`} stroke={hot} strokeWidth="1.5"/>
      {chart.anchor!==undefined&&<circle cx={marker} cy={y(chart.anchor)} r="4.8" fill={hot} stroke={paper} strokeWidth="1.6"/>}
      <rect x={first-10} width={last-first+22} height={height} fill="transparent" {...drag(w,first,last,seek)}/>
    </svg>
    <div style={{...hint,...row,justifyContent:'space-between'}}>
      <span>{axis}{z(' · 按点重算',' · sampled')}</span>
      {move&&<span>{z('拖动竖线改频率','Drag the frequency marker')}</span>}
    </div>
    {showPeak&&<div style={{...row,fontSize:13,marginTop:4}}>
      <b style={{color:ink}}>{n.cutoff?z('截止频率','Cutoff'):'f₀'} = {metric(f0,'Hz',6)}</b>
      {move&&!same(f0,at,1e-12)&&<button type="button" style={control}
        onClick={()=>move(f0)}>{n.cutoff?z('到截止点','Tune to cutoff'):z('到谐振点','Tune to resonance')}</button>}
    </div>}
    {n.resonance?.band&&<div style={hint}>
      {z('半功率频率','Half-power frequencies')} {n.resonance.band.map(f=>metric(f,'Hz',6)).join(' · ')}
    </div>}
    {chart.points.some(v=>v.value===undefined)&&<div style={hint}>
      {z('断口表示理想模型在这里没有有限读数。','A gap marks a missing finite value in the ideal model.')}
    </div>}
  </>
}
