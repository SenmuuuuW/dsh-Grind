import { useRef, useState } from 'react'
import type { CSSProperties } from 'react'
import type { ChalkViewProps, Revise } from '../../../model/lecture/chalk/types.js'
import { nominal, unitOf } from '../../../model/lecture/chalk/circuit-net.js'
import { solve } from '../../../model/lecture/chalk/circuit-solve.js'
import { blue, hot, ink, line, paper, sub } from './circuit-parts.js'
import type { DiagramProps } from './circuit-parts.js'

type Update=Omit<Revise,'type'|'target'>
const control:CSSProperties={font:'inherit',fontSize:14,border:'1px solid '+line,borderRadius:7,color:ink,
  padding:'5px 9px',background:paper,minHeight:36,maxWidth:'100%'}
const stack:CSSProperties={display:'flex',alignItems:'center',gap:8,flexWrap:'wrap',margin:'6px 0'}
const fresh=(ids:string[],base:string)=>{
  let k=1
  while(ids.includes(base+k))k++
  return base+k
}
export function Edit({d,props}:{d:DiagramProps;props:ChalkViewProps}){
  const {zh,active:p,s}=d
  const {scene,edit}=props
  const [warning,warn]=useState('')
  const [a,endA]=useState(p.a),[b,endB]=useState(p.b)
  const anchor=useRef(p.value).current
  const issue=(msg:string)=>warn(msg.split(' / ')[zh?0:1]??msg)
  const nodes=s.net.nodes,id=p.id
  const apply=(update:Update)=>{
    try{
      const pending=scene.parts.filter(x=>!update.drop?.includes(x.id)).map(x=>({...x,...update.set?.find(change=>change.id===x.id)}))
      solve({...scene,parts:[...pending,...(update.add??[])]})
      warn('')
      edit?.(update)
    }catch(e){issue(e instanceof Error?e.message:'')}
  }
  const tweak=(value:number)=>apply({set:[{id,value}]})
  const valid=Number.isFinite
  const signed=p.kind==='source'||p.kind==='current'
  const scale=Math.abs(anchor)||1
  const min=signed?-2*scale:p.kind==='diode'?0:scale/100
  const max=2*scale
  const name=unitOf(p.kind)
  const ids=scene.parts.map(part=>part.id)
  function series(){
    const r=fresh(ids,'R'),pin=fresh(nodes,'J')
    apply({add:[{id:r,kind:'resistor',a:pin,b:p.b,value:p.value}],set:[{id,b:pin}],focus:[r]})
  }
  function shunt() {
    const r=fresh(ids,'R')
    apply({add:[{id:r,kind:'resistor',a:p.a,b:p.b,value:p.value}],focus:[r]})
  }
  return <div style={{marginTop:7,fontSize:14}}>
    {['resistor','lamp','source','current','capacitor','diode'].includes(p.kind)&&
      <div style={stack}>
        <label style={{display:'inline-flex',alignItems:'center',gap:5,color:sub}}>
          <span>{id}</span>
          <input type="number" step="any" defaultValue={p.value} key={p.value}
            aria-label={id+' / '+name} style={{...control,width:'9ch',paddingInline:5,textAlign:'center'}}
            onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();e.currentTarget.blur()}else if(e.key==='Escape')e.currentTarget.value=String(p.value)}}
            onBlur={e=>{const n=e.currentTarget.valueAsNumber
              if(valid(n)&&n!==p.value)tweak(n)
              e.currentTarget.value=String(p.value)}}/>
          <span>{name}</span>
        </label>
        <input type="range" min={Math.min(min,p.value)} max={Math.max(max,p.value)} step="any" value={p.value}
          aria-label={(zh?'调节 ':'Vary ')+id} aria-valuetext={nominal(p,zh)}
          onChange={e=>tweak(Number(e.currentTarget.valueAsNumber.toPrecision(4)))}
          style={{accentColor:blue,width:98,flex:'1 0 96px',minHeight:30,margin:0}}/>
      </div>}
    {p.kind==='switch'&&<button type="button" style={control}
      onClick={()=>apply({set:[{id,closed:!p.closed}]})}>{zh?(p.closed?'断开 ':'闭合 '):(p.closed?'Open ':'Close ')}{id}</button>}
    {p.kind!=='opamp'&&<details>
      <summary style={{cursor:'pointer',color:sub,padding:'8px 0'}}>{zh?'改接线':'Rewire'} · {id}</summary>
      <div style={stack}>
        {[a,b].map((node,k)=><label style={{display:'inline-flex',alignItems:'center',gap:4}} key={k}>
          <span>{k===0?'a':'b'}</span>
          <select aria-label={id+(k===0?' a':' b')} value={node} style={control}
            onChange={e=>(k===0?endA:endB)(e.currentTarget.value)}>
            {nodes.map(v=><option value={v} key={v}>{v}</option>)}
          </select>
        </label>)}
        <button type="button" style={control} onClick={()=>apply({set:[{id,a,b}]})}>{zh?'接好':'Connect'}</button>
      </div>
      {p.kind==='resistor'&&<div style={stack}>
        <button type="button" style={control} onClick={series}>{zh?'串联同值电阻':'Add equal R in series'}</button>
        <button type="button" style={control} onClick={shunt}>{zh?'并联同值电阻':'Add equal R in parallel'}</button>
        <button type="button" style={control} onClick={()=>apply({drop:[id],focus:[]})}>{zh?'移除':'Remove'}</button>
      </div>}
    </details>}
    {warning&&<div role="alert" style={{color:hot}}>{warning}</div>}
  </div>
}
