import { useEffect, useState } from 'react'
import { end, num, say } from '../../../model/lecture/chalk/incline-model.js'
import { blue, hot, ink, line, tilt, type Data } from './incline-drawing.js'
import { apart, button, hint, row, rule } from './incline-read.js'

interface FieldProps {name:string;value:number|undefined;save:(v:number)=>void;step:number}
function Value({name,value,save,step}:FieldProps){
  const raw=value===undefined?'':String(+value.toPrecision(name.includes('°')?6:11))
  const [text,set]=useState(raw)
  useEffect(()=>set(raw),[raw])
  return <label style={{display:'grid',gap:2,minWidth:0}}>
    <span style={hint}>{name}</span>
    <input type="number" value={text} step="any" aria-label={name} placeholder="—"
      onChange={e=>set(e.currentTarget.value)}
      onBlur={()=>{
        if(text.trim()&&Number.isFinite(+text)&&text!==raw)save(+text)
        set(raw)
      }}
      onKeyDown={e=>{
        if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}
        else if(e.key==='Escape'){e.stopPropagation();set(raw)}
        else if(['ArrowUp','ArrowDown'].includes(e.key)){
          e.preventDefault();e.stopPropagation()
          const v=(text!==''&&Number.isFinite(+text)?+text:value??0)+(e.key==='ArrowUp'?step:-step)
          save(+v.toPrecision(12))
        }
      }}
      style={{fontFamily:'inherit',fontSize:16,padding:'5px 7px',minHeight:34,width:'100%',boxSizing:'border-box',
        border:'1px solid '+line,borderRadius:6,color:ink,background:'transparent'}}/>
  </label>
}
export function Editor({d}:{d:Data}){
  const {change,ramp:r,zh,turn}=d,z=say(zh)
  if(!change)return null
  const adjust=(key:string,v:number)=>{
    if(key==='angle'){
      if(v<0||v>=90)return change({set:[{id:r.plane.id,angle:v}]})
      return change(tilt(r,v))
    }
    const onSlope=['mu','static','g'].includes(key)
    const state=v===0?'rest':r.state==='rest'?v<0?'down':'up':r.state
    change({set:[{id:onSlope?r.plane.id:r.block.id,[key]:v,...key==='speed'?{state}:{}}],
      focus:[onSlope?r.plane.id:r.block.id]})
  }
  const bound=Math.max(1,r.tan*1.45,(r.limit??0)*1.12,(r.mu??0)*1.12)
  const range=r.tan<=1e4&&(r.mu??0)<=r.tan+1e-12
  const angle=z('倾角 θ / °','Angle θ / °'),mode=z('静摩擦因数 μs','Static μs')
  return <div style={rule}>
    {turn!==undefined&&<div style={{...row,gap:6}}>
      {turn>0&&<button type="button" onClick={()=>change({at:Math.floor(turn/2)})} style={button}>
        {r.state==='up'?z('上滑时','Going up'):z('下滑时','Going down')}</button>}
      <button type="button" onClick={()=>change({at:turn})} style={button}>{turn?z('速度刚到 0','At zero speed'):z('松手时','Release')}</button>
      {turn<end&&<button type="button" onClick={()=>change({at:Math.round((turn+end)/2)})} style={button}>
        {z('接下来','What follows')}</button>}
      {turn<end&&<button type="button" onClick={()=>change({at:end})} style={button}>{z('看最后','End')}</button>}
    </div>}
    <div style={{...apart,marginTop:10}}>
      <span>{mode} · {r.limit===undefined?z('未给出','unknown'):num(r.limit,7)}</span>
      {range&&!r.block.returns&&<button style={{...button,color:hot,border:'none',padding:'3px 1px'}}
        type="button" onClick={()=>adjust('static',Math.max(r.tan,r.mu??0))}>{z('调到临界值','Set threshold')} {num(r.tan,6)}</button>}
    </div>
    {r.limit!==undefined?<input type="range" aria-label={mode} style={{width:'100%',height:27,accentColor:hot,margin:0}}
      min={r.mu??0} max={Math.min(bound,1e4)} step="any" value={r.limit} aria-valuetext={num(r.limit)}
      onChange={e=>adjust('static',e.currentTarget.valueAsNumber)}/>:<div style={hint}>
      {z('填入 μs 试试不同情况。空着时只用已知条件。','Add μs to try a case. A blank keeps it unknown.')}</div>}
    <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(102px,1fr))',gap:'6px 9px',marginTop:6}}>
      <Value name={angle} value={r.angle} step={1} save={v=>adjust('angle',v)}/>
      <Value name={z('动摩擦 μk','Kinetic μk')} value={r.mu} step={.05} save={v=>adjust('mu',v)}/>
      <Value name={z('静摩擦 μs','Static limit μs')} value={r.limit} step={.05} save={v=>adjust('static',v)}/>
      <Value name={z('初速 / m/s','Speed / m/s')} value={r.speed} step={.5} save={v=>adjust('speed',v)}/>
      <Value name="g / m/s²" value={r.g} step={.2} save={v=>adjust('g',v)}/>
      <Value name={z('质量 / kg','Mass / kg')} value={r.m} step={.25} save={v=>adjust('m',v)}/>
      {r.time!==undefined&&<Value name={z('观察至 / s','Observe to / s')} value={r.time} step={.1} save={v=>adjust('time',v)}/>}
    </div>
    <div style={{...row,marginTop:9}}>
      <span style={hint}>{z('初速度方向','Launch')}</span>
      {(['up','down'] as const).map(k=><button key={k} type="button" style={{...button,color:r.state===k?ink:blue}}
        disabled={r.speed===0||r.block.returns!==undefined} aria-pressed={r.state===k}
        onClick={()=>change({set:[{id:r.block.id,state:k,...r.speed===undefined?{}:{speed:r.speed}}],at:0})}>
        {k==='up'?z('向上','Up'):z('向下','Down')}</button>)}
      <span style={hint}>{z('拖蓝色圆点可改倾角。','Drag the blue handle to tilt.')}</span>
    </div>
  </div>
}
