import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent } from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import type { Frame } from '../../../model/lecture/chalk/wave-solve.js'
import { clamp } from '../../../model/lecture/chalk/wave-units.js'

export const ink='var(--chalk-ink,#242c44)',sub='var(--chalk-sub,#58647b)',line='var(--chalk-line,#ccd7e3)'
export const paper='var(--chalk-paper,#fff)',blue='var(--chalk-blue,#4D6BFE)',hot='var(--chalk-hot,#BA511B)',green='var(--chalk-green,#087561)'
export const hint:CSSProperties={color:sub,fontSize:12}
export const row:CSSProperties={display:'flex',alignItems:'center',gap:'4px 12px',flexWrap:'wrap',minWidth:0}
export const apart:CSSProperties={...row,justifyContent:'space-between'}
export const rule:CSSProperties={borderTop:'1px solid '+line,paddingTop:9,marginTop:9}
export const btn:CSSProperties={fontFamily:'inherit',fontSize:13,fontWeight:530,color:blue,borderRadius:6,
  background:'transparent',border:'1px solid '+line,padding:'6px 10px',cursor:'pointer',minHeight:32}
export const ghost:CSSProperties={...btn,padding:'4px 1px',minHeight:27,border:0}
export const chart:CSSProperties={display:'block',maxWidth:'100%',fontFamily:'inherit',fontVariantNumeric:'tabular-nums'}
export function styleOf(i:number){
  return {color:i%2===0?green:sub,dash:['6 3','2 4','9 3 2 3','3 3 8 3'][i%4]!,mark:i%2===0?'line':'dot'}
}
export interface Shared extends ChalkViewProps, Frame {
  w:number
  /** Positive half-scale in SI; curves share it across space, time and peer views. */
  extent:number
  inspectId?:string|undefined
  select:(id:string)=>void
}
export function useWidth(narrow:boolean){
  const ref=useRef<HTMLDivElement>(null)
  const [width,setWidth]=useState(narrow?316:600)
  useEffect(()=>{
    const root=ref.current
    if(!root)return
    function update(){
      if(root?.clientWidth)setWidth(Math.max(196,Math.floor(root.clientWidth)))
    }
    update()
    if(typeof ResizeObserver==='undefined')return
    const observer=new ResizeObserver(update)
    observer.observe(root)
    return ()=>observer.disconnect()
  },[])
  return {ref,width}
}
export function arrow(x:number,y:number,angle:number,color:string,size=6){
  const p=`M0 0L${-size} ${-size*.55}L${-size*.78} 0L${-size} ${size*.55}Z`
  return <path d={p} transform={`translate(${x} ${y}) rotate(${angle})`} fill={color}/>
}
export function band(tag:string,now:string,fraction:number,move?:((fraction:number)=>void)|undefined,steps=200,vertical=false){
  if(!move)return {role:'img' as const,'aria-label':tag+' · '+now}
  function key(e:KeyboardEvent<SVGSVGElement>){
    const change=(e.shiftKey?10:1)/steps
    const target=e.key==='ArrowUp'||e.key==='ArrowRight'?fraction+change:
      e.key==='ArrowLeft'||e.key==='ArrowDown'?fraction-change:
        e.key==='Home'?0:e.key==='End'?1:e.key==='PageUp'?fraction+.1:e.key==='PageDown'?fraction-.1:undefined
    if(target===undefined)return
    e.preventDefault()
    e.stopPropagation()
    move?.(clamp(target,0,1))
  }
  const v=Math.round(1e5*fraction)/1e3
  return {role:'slider' as const,tabIndex:0,'aria-label':tag,'aria-valuetext':now,'aria-valuemin':0,
    'aria-valuemax':100,'aria-valuenow':clamp(v,0,100),'aria-orientation':vertical?'vertical' as const:'horizontal' as const,onKeyDown:key}
}
type Pointer=PointerEvent<SVGRectElement>
export function drag(from:number,to:number,move?:((fraction:number)=>void)|undefined,vertical=false){
  if(!move)return {pointerEvents:'none' as const}
  function shift(e:Pointer){
    const el=e.currentTarget.ownerSVGElement
    if(!el)return
    const bounds=el.getBoundingClientRect()
    if(!bounds.width||!bounds.height)return
    const at=vertical?(e.clientY-bounds.top)*el.height.baseVal.value/bounds.height:
      (e.clientX-bounds.left)*el.width.baseVal.value/bounds.width
    move?.(clamp((at-from)/(to-from),0,1))
    e.stopPropagation()
  }
  function down(e:Pointer){
    if(e.button!==0||!e.isPrimary)return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    e.currentTarget.ownerSVGElement?.focus({preventScroll:true})
    shift(e)
  }
  function held(e:Pointer){
    if(e.currentTarget.hasPointerCapture?.(e.pointerId))shift(e)
  }
  return {style:{touchAction:vertical?'none':'pan-y',cursor:vertical?'ns-resize':'ew-resize'},
    onPointerDown:down,onPointerMove:held,onPointerUp:held}
}
export function diamond(x:number,y:number,color=hot,size=6){
  return <path d={`M${x} ${y-size}l${size} ${size}l${-size} ${size}l${-size} ${-size}Z`}
    fill={paper} stroke={color} strokeWidth="1.8"/>
}
export function arrowDot(x:number,y:number,vertical:number){
  const sign=vertical>0?-1:1,l=5+17*Math.abs(vertical)
  return <g>
    {Math.abs(vertical)>1e-6&&<>
      <path d={`M${x} ${y}v${sign*l}`} stroke={hot} strokeWidth="1.8"/>
      {arrow(x,y+sign*l,sign*90,hot,7)}
    </>}
    <circle cx={x} cy={y} r="5.2" stroke={paper} strokeWidth="1.8" fill={hot}/>
    <circle cx={x} cy={y} r="1.3" fill={paper}/>
  </g>
}
