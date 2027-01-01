import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import type { Edge, Setup } from '../../../model/lecture/chalk/phasor-net.js'
import type { Response } from '../../../model/lecture/chalk/phasor-solve.js'

export const blue='var(--chalk-blue)',ink='var(--chalk-ink)',sub='var(--chalk-sub)',line='var(--chalk-line)',
  paper='var(--chalk-paper)',hot='var(--chalk-hot)',green='var(--chalk-green)'
export const row:CSSProperties={display:'flex',alignItems:'center',gap:'6px 12px',flexWrap:'wrap'}
export const hint:CSSProperties={fontSize:12.5,lineHeight:1.52,color:sub}
export const divider:CSSProperties={borderTop:`1px solid ${line}`,marginTop:9,paddingTop:8}
export const small:CSSProperties={font:'inherit',lineHeight:1.35,color:ink,background:'transparent',cursor:'pointer',
  padding:'4px 1px',minHeight:28,border:'none',borderBottom:'2px solid transparent',borderRadius:0}
export const control:CSSProperties={...small,padding:'5px 8px',border:`1px solid ${line}`,borderRadius:6,
  fontSize:13,maxWidth:'100%',minHeight:32,boxSizing:'border-box'}
export function tab(on:boolean):CSSProperties{
  return {...small,fontWeight:on?600:400,color:on?blue:sub,borderBottomColor:on?blue:'transparent'}
}
export interface Shared extends ChalkViewProps {
  n:Setup
  state:Response
  active:Edge
  w:number
  select:(e:Edge)=>void
}
export const color=(e:Edge)=>e.kind==='inductor'?hot:e.kind==='capacitor'?green:e.kind==='resistor'?blue:ink
export const span=(s:string)=>Array.from(s).reduce((v,c)=>v+(/[\u4e00-\u9fff]/.test(c)?14:/[ il.,:1]/.test(c)?5:8),0)
export function widthOf(narrow:boolean){
  const [width,set]=useState(narrow?320:580)
  const ref=useRef<HTMLDivElement>(null)
  useEffect(()=>{
    const box=ref.current
    if(!box)return
    const sync=()=>{if(box.clientWidth)set(box.clientWidth)}
    sync()
    if(typeof ResizeObserver==='undefined')return
    const observer=new ResizeObserver(sync)
    observer.observe(box)
    return ()=>observer.disconnect()
  },[])
  return {ref,w:Math.max(238,width)}
}
export function choose(e:Edge,name:string,act:Shared['select']){
  return {role:'button','aria-label':name,'data-chalk-id':e.id,tabIndex:0,
    onClick:()=>act(e),
    onKeyDown:(event:KeyboardEvent)=>{
      if(event.key==='Enter'||event.key===' '){event.preventDefault();act(e)}
    },style:{cursor:'pointer'}}
}
export function drag(w:number,left:number,right:number,apply?:((u:number)=>void)|undefined){
  function seek(e:PointerEvent<SVGElement>,down=false){
    if(!apply)return
    const item=e.currentTarget
    if(down)item.setPointerCapture(e.pointerId)
    else if(!item.hasPointerCapture(e.pointerId))return
    const box=(item.ownerSVGElement??item).getBoundingClientRect()
    const x=(e.clientX-box.left)*w/box.width
    apply(Math.min(1,Math.max(0,(x-left)/(right-left))))
  }
  return apply?{onPointerDown:(e:PointerEvent<SVGElement>)=>seek(e,true),
    onPointerMove:(e:PointerEvent<SVGElement>)=>seek(e),
    style:{cursor:'ew-resize',touchAction:'pan-y',userSelect:'none'} as CSSProperties}:{}
}
export function slider(label:string,value:number,min:number,max:number,apply?:((u:number)=>void)|undefined,step=1){
  if(!apply)return {role:'img','aria-label':label}
  return {role:'slider',tabIndex:0,'aria-valuenow':value,'aria-valuemin':min,'aria-valuemax':max,'aria-label':label,
    onKeyDown:(e:KeyboardEvent)=>{
      const dx=(max-min)/10
      const to:Record<string,number>={Home:min,End:max,ArrowRight:value+step,ArrowLeft:value-step,PageUp:value+dx,PageDown:value-dx}
      if(Object.hasOwn(to,e.key)){
        e.preventDefault()
        apply(Math.min(max,Math.max(min,to[e.key]!)))
      }
    }}
}
export function arrow(x:number,y:number,angle:number,color:string,size=7){
  return <path d={`M0 0L${-size} ${-size*.48}L${-size*.82} 0L${-size} ${size*.48}Z`} stroke="none" fill={color}
    transform={`translate(${x} ${y}) rotate(${angle})`}/>
}
