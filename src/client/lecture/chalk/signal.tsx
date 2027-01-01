import { useEffect, useRef, useState } from 'react'
import type { ChalkViewProps, Part } from '../../../model/lecture/chalk/types.js'
import { args, digital, indexAt, rangeForOutput, sampling, sources } from '../../../model/lecture/chalk/signal-network.js'
import { connection, fmt, focus, sampled, stamp } from '../../../model/lecture/chalk/signal-read.js'
import { products, solve, type Trace } from '../../../model/lecture/chalk/signal-solve.js'
import { blue, Diagram, dim, hot, ink, line } from './signal-diagram.js'
import { button, Editor } from './signal-edit.js'
import { Waves } from './signal-waves.js'
import { Overlap } from './signal-overlap.js'

function Details({t,p,zh,hidden}:{t:Trace;p:Part;zh:boolean;hidden:boolean}){
  const rows=p.kind==='conv'&&!hidden?products(t,p,t.at):[]
  const samples=hidden?[]:sampled(t,p)
  const show=samples.length>0&&p.kind==='sample'&&digital(t.byId.get(String(p.input))!)
  const z=(a:string,b:string)=>zh?a:b
  return <div style={{display:'grid',gap:4,padding:'4px 4px 8px',fontSize:13,overflowWrap:'anywhere',color:dim}}>
    <div><strong style={{fontWeight:600,color:blue}}>{p.id}</strong>{'  ·  '}{connection(p,zh)}</div>
    {show&&<div>{z('按取样顺序','Sample order')}{'  '}
      <b style={{letterSpacing:2,fontVariantNumeric:'tabular-nums',color:ink}}>{samples.map(v=>fmt(v)).join('')}</b>
    </div>}
    {rows.length>0&&<div style={{display:'flex',gap:12,alignItems:'center',overflowX:'auto',padding:'6px 0'}}>
      <div style={{display:'grid',gap:5,flex:'none',color:ink}}>
        <span>{args(p)[0]}[k]</span>
        <span>{args(p)[1]}[{indexAt(t)}−k]</span>
        <span style={{borderTop:`1px solid ${line}`}}>{z('积','Product')}</span>
      </div>
      {rows.map(({k,left,right,term})=><div key={k} style={{display:'grid',gap:5,textAlign:'center',flex:'none',minWidth:26}}>
        <span style={{color:ink}}>{fmt(left)}</span>
        <span style={{color:blue}}>× {fmt(right)}</span>
        <b style={{borderTop:`1px solid ${line}`,color:hot}}>{fmt(term)}</b>
      </div>)}
    </div>}
  </div>
}
export function View(props:ChalkViewProps){
  const {scene,zh,narrow,edit,hidden,guess,predict,pick}=props
  const outer=useRef<HTMLDivElement>(null)
  const [width,resize]=useState(narrow?300:524)
  const [selected,selectId]=useState<string>()
  const [sample,setSample]=useState<{id:string;index:number}>()
  useEffect(()=>{
    const node=outer.current
    if(!node)return
    const measure=()=>{if(node.clientWidth)resize(node.clientWidth)}
    measure()
    if(typeof ResizeObserver==='undefined')return
    const watcher=new ResizeObserver(measure)
    watcher.observe(node)
    return ()=>watcher.disconnect()
  },[])
  useEffect(()=>{selectId(undefined);setSample(undefined)},[scene.id,scene.focus?.join(' ')])
  const select=(id:string,index?:number)=>{selectId(id);setSample(index===undefined?undefined:{id,index});pick?.(id)}
  let t:Trace
  try{t=solve(scene)}catch(e){
    return <p role="status">{e instanceof Error?e.message:zh?'请检查时间轴和接线。':'Check the time base and wires.'}</p>
  }
  const target=focus(t,scene)
  const active=selected?t.byId.get(selected)??target:target
  const chosen=hidden?target:active
  const binary=digital(target)||sampling(target)&&digital(t.byId.get(String(target.input))!)
  const w=Math.max(225,width)
  const seek=edit&&!hidden?(n:number)=>edit({at:n}):undefined
  const conv=t.parts.find(p=>p.kind==='conv')
  if(conv&&t.parts.length===3&&new Set(args(conv)).size===2&&rangeForOutput(conv,t.byId).last===indexAt(t,t.end)){
    return <div ref={outer} style={{width:'100%',maxWidth:'100%',minWidth:0,overflowX:'auto',fontSize:13,
      lineHeight:1.45,color:ink,fontVariantNumeric:'tabular-nums'}}>
      <Overlap masked={props.preview==='pairs'} t={t} p={conv} width={w} zh={zh} hidden={hidden} select={select} selected={sample} seek={seek}/>
      {!hidden&&<details style={{color:dim,padding:'4px 3px 8px'}}>
        <summary style={{cursor:'pointer',fontSize:12}}>{zh?'同一时段的原始波形和接线':'Aligned signals and connections'}</summary>
        {t.parts.some(row=>row.kind==='seq'&&row.start!==undefined&&row.start!==0)&&
          <p style={{margin:'6px 0',fontSize:12}}>{zh?'这里按输出的下标 n 同时读原始序列。上面相乘的两项，各有自己的下标。':'These tracks share the output index n. The paired samples above have separate indices.'}</p>}
        <Diagram net={t} w={w} zh={zh} select={select} hidden={false} active={chosen.id}/>
        <Waves net={t} w={w} active={chosen.id} target={conv.id} zh={zh} hidden={false} select={select} seek={seek}/>
      </details>}
      {edit&&!hidden&&<Editor {...props} net={t} active={chosen} select={select} sample={sample?.id===chosen.id?sample.index:undefined}/>}
    </div>
  }
  return <div ref={outer} style={{minWidth:0,width:'100%',maxWidth:'100%',color:ink,fontSize:13,lineHeight:1.45,
    fontVariantNumeric:'tabular-nums',overflowX:'auto'}}>
    <Diagram net={t} w={w} zh={zh} select={select} hidden={hidden} active={chosen.id}/>
    <Details t={t} p={chosen} zh={zh} hidden={hidden}/>
    <div style={{display:'flex',fontSize:13,alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',
      gap:4,borderTop:`1px solid ${line}`,padding:'8px 4px 1px'}}>
      <span style={{color:hot,fontWeight:600}}>{stamp(t)}</span>
      {seek&&<span style={{color:dim,fontSize:12}}>{zh?'拖竖线 · 点元件改接':'Drag the cursor · Select a block'}</span>}
    </div>
    <Waves net={t} w={w} active={chosen.id} target={target.id} zh={zh} hidden={hidden} select={select}
      seek={seek} guess={guess} predict={predict}/>
    {hidden&&predict&&binary&&!sources.includes(target.kind)&&<div style={{display:'flex',gap:7,padding:4,alignItems:'center'}}>
      <span>{zh?'标出你的预测':'Place your prediction'} · {target.id}</span>
      {[0,1].map(v=><button key={v} type="button" aria-pressed={guess===v}
        style={{...button,minWidth:40,borderColor:guess===v?blue:line}} onClick={()=>predict(v)}>{v}</button>)}
    </div>}
    {edit&&!hidden&&<Editor {...props} net={t} active={chosen} select={select}/>}
  </div>
}
