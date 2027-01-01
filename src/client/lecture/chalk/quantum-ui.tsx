import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import type { ChalkViewProps, Part } from '../../../model/lecture/chalk/types.js'
import { fmt } from '../../../model/lecture/chalk/quantum-base.js'
import type { Update } from '../../../model/lecture/chalk/quantum-revise.js'

export const ink='var(--chalk-ink)',sub='var(--chalk-sub)',paper='var(--chalk-paper)',line='var(--chalk-line)'
export const blue='var(--chalk-blue)',green='var(--chalk-green)',hot='var(--chalk-hot)'
export const row:CSSProperties={display:'flex',gap:'6px 11px',alignItems:'center',flexWrap:'wrap'}
export const button:CSSProperties={background:paper,color:blue,border:`1px solid ${line}`,font:'inherit',
  borderRadius:7,padding:'5px 8px',minHeight:33,cursor:'pointer',maxWidth:'100%'}
export const textButton:CSSProperties={background:'none',font:'inherit',padding:'3px 1px',border:0,
  borderBottom:'2px solid transparent',minHeight:28,cursor:'pointer',maxWidth:'100%',color:sub}
export const hint:CSSProperties={fontSize:12,color:sub,overflowWrap:'anywhere'}
export const hr:CSSProperties={borderTop:`1px solid ${line}`,paddingTop:7,marginTop:6}
export interface Props extends ChalkViewProps {
  w:number
  selected:Part
  apply:((c:Update,end?:boolean)=>void)|undefined
  select:(p:Part)=>void
}
export function useWidth(narrow:boolean){
  const ref=useRef<HTMLDivElement>(null)
  const [width,set]=useState(narrow?296:524)
  useEffect(()=>{
    const el=ref.current
    if(!el)return
    const update=()=>{if(el.clientWidth)set(el.clientWidth)}
    update()
    if(typeof ResizeObserver==='undefined')return
    const watch=new ResizeObserver(update)
    watch.observe(el)
    return ()=>watch.disconnect()
  },[])
  return {ref,w:Math.max(246,width)}
}
export function scrub(w:number,x:number,width:number,snap:number,write:((v:number)=>void)|undefined){
  function seek(e:PointerEvent<SVGElement>,press=false){
    if(!write)return
    const el=e.currentTarget
    if(press)el.setPointerCapture(e.pointerId)
    else if(!el.hasPointerCapture(e.pointerId))return
    const rect=(el.ownerSVGElement??el).getBoundingClientRect()
    write(Math.round(Math.max(0,Math.min(1,((e.clientX-rect.left)*w/rect.width-x)/width))*snap))
  }
  return write?{
    onPointerDown:(e:PointerEvent<SVGElement>)=>seek(e,true),
    onPointerMove:(e:PointerEvent<SVGElement>)=>seek(e),
    style:{cursor:'ew-resize',touchAction:'pan-y',userSelect:'none'} as CSSProperties,
  }:{}
}
export function keys(value:number,max:number,label:string,set?:(n:number)=>void){
  if(!set)return {}
  return {role:'slider',tabIndex:0,'aria-label':label,'aria-valuemin':0,'aria-valuemax':max,'aria-valuenow':value,
    onKeyDown:(e:KeyboardEvent)=>{
      const n=Math.max(1,Math.round(max/10))
      const next:Record<string,number>={Home:0,End:max,ArrowRight:value+1,ArrowLeft:value-1,PageUp:value+n,PageDown:value-n}
      if(Object.hasOwn(next,e.key)){e.preventDefault();set(Math.min(max,Math.max(0,next[e.key]!)))}
    }}
}
export function target(p:Part,label:string,select:(p:Part)=>void){
  return {role:'button',tabIndex:0,'data-chalk-id':p.id,'aria-label':label,onClick:()=>select(p),
    onKeyDown:(e:KeyboardEvent)=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();select(p)}},
    style:{cursor:'pointer'}}
}
interface Curve {
  w:number
  series:number[]
  at:number
  value?:number
  first:string
  last:string
  min?:number
  max?:number
  name:string
  color?:string
  set?:((i:number)=>void)|undefined
}
export function Curve({w,series,at,value,first,last,min,max,name,color=blue,set}:Curve){
  const length=series.length-1,lo=min??Math.min(...series),top=max??Math.max(...series)
  if(length<1)return null
  const hi=top===lo?lo+Math.max(1,Math.abs(lo)*.1):top
  const digits=Math.max(fmt(hi,3).length,fmt(lo,3).length)
  const h=w<460?108:119,x0=Math.max(51,10+digits*7.5),x1=w-16,y0=13,y1=h-25
  const x=(n:number)=>x0+(x1-x0)*n/length,y=(v:number)=>y1-(v-lo)*(y1-y0)/(hi-lo)
  return <svg width={w} height={h} style={{display:'block',fontFamily:'inherit',touchAction:set?'pan-y':'auto'}}
    role={set?'slider':'img'} aria-label={name} {...keys(at,length,name,set)}>
    <g fill={sub} fontSize="12" textAnchor="end">
      <text x={x0-7} y={y0+4}>{fmt(hi,3)}</text>
      <text x={x0-7} y={y1+4}>{fmt(lo,3)}</text>
      <text x={x1} y={y1+19}>{last}</text>
      <text x={x0} y={y1+19} textAnchor="start">{first}</text>
    </g>
    <path d={`M${x0} ${y0}V${y1}H${x1}`} stroke={line} fill="none"/>
    <path d={`M${x0} ${y0}H${x1}`} stroke={line} strokeDasharray="3 4"/>
    <path d={series.map((v,i)=>`${i?'L':'M'}${x(i)} ${y(v)}`).join('')} stroke={color} strokeWidth="2.2"
      strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    <path d={`M${x(at)} ${y0}V${y1}`} stroke={hot} strokeWidth="1.4"/>
    <circle cx={x(at)} cy={y(value??series[at]!)} r="4.6" fill={hot} stroke={paper} strokeWidth="1.4"/>
    <rect width={w} height={h} fill="transparent" {...scrub(w,x0,x1-x0,length,set)}/>
  </svg>
}
export function Guess({guess,hidden,predict,zh}:{guess:number|undefined;hidden:boolean;predict:Props['predict'];zh:boolean}){
  if(hidden?!predict:!Number.isFinite(guess))return null
  return <div style={{...row,...hint,marginTop:4}}>
    <span style={{color:hot}}>◇ {zh?'你的预测':'Your prediction'} {guess===undefined?'':fmt(guess)+'%'}</span>
    {hidden&&predict&&<input type="range" min={0} max={100} step={1} value={guess??50} style={{minWidth:100,flex:1,accentColor:hot}}
      aria-label={zh?'预测百分比':'Predicted percentage'} onChange={e=>predict(e.currentTarget.valueAsNumber)}/>}
  </div>
}
export function Diamond({x,y}:{x:number;y:number}){
  return <path d={`M${x} ${y-7}l6 7 -6 7 -6 -7Z`} fill={paper} stroke={hot} strokeWidth="1.8"/>
}
