import { useRef } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react'
import type { Scene } from '../../../model/lecture/chalk/catalyst-state.js'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { tex } from '../../ui/tex.js'

export const ink='var(--chalk-ink)',sub='var(--chalk-sub)',line='var(--chalk-line)',paper='var(--chalk-paper)'
export const blue='var(--chalk-blue)',hot='var(--chalk-hot)',green='var(--chalk-green)'
export const mix=(c:string,n:number)=>'color-mix(in srgb, '+c+' '+n+'%, transparent)'
export const clamp=(x:number,l:number,r:number)=>Math.max(l,Math.min(x,r))
export const snap=(x:number)=>Number(x.toPrecision(8))
export const font:CSSProperties={fontFamily:'inherit',fontSize:13,fontVariantNumeric:'tabular-nums'}
export const row:CSSProperties={display:'flex',alignItems:'center',flexWrap:'wrap',gap:'5px 13px'}
export const quiet:CSSProperties={...font,color:sub,lineHeight:1.5}
export const svg:CSSProperties={display:'block',width:'100%',overflow:'visible',userSelect:'none',...font}
export const halo={stroke:paper,strokeWidth:4,paintOrder:'stroke' as const,strokeLinejoin:'round' as const}
export const bareDash='6 5'
export interface Props {w:number;p:ChalkViewProps;s:Scene}
export const object=(p:ChalkViewProps,id:string,label:string)=>({
  'data-chalk-id':id,'aria-label':label,onClick:()=>p.pick?.(id)
})
export function MathLine({body}:{body:string}){
  return <span style={{display:'inline-block',fontSize:15,overflowX:'auto',maxWidth:'100%',paddingBlock:3}}
    dangerouslySetInnerHTML={{__html:tex(body)}}/>
}
export function Key({tone,children}:{tone:'before'|'after'|'end';children:ReactNode}){
  const c=tone==='after'?blue:tone==='end'?green:sub
  return <span style={{...row,gap:6,color:c,flexWrap:'nowrap'}}>
    <svg aria-hidden width={23} height={12} style={{flexShrink:0}}>
      <path d="M1 6h21" stroke={c} strokeWidth={tone==='after'?2.4:1.9}
        strokeDasharray={tone==='before'?bareDash:tone==='end'?'2 3':undefined}/>
      {tone==='before'?<circle cx={11} cy={6} r={3.7} stroke={c} strokeWidth={1.8} fill={paper}/>:
        tone==='after'?<path d="M11 1l5 5-5 5-5-5Z" fill={c}/>:null}
    </svg>
    {children}
  </span>
}

interface DragProps {
  label:string;id:string;min:number;max:number;value:number;step:number
  move:(value:number)=>void
  coordinate:(x:number,y:number)=>number
  children:ReactNode
  axis?:'horizontal'|'vertical'
  cursor?:string
}
/** Reading screen CTM also works inside a scaled or scrolled lecture board. */
export function Drag({label,id,min,max,value,step,move,coordinate,children,axis,cursor}:DragProps){
  const active=useRef<number|null>(null)
  const read=(e:PointerEvent<SVGGElement>)=>{
    const el=e.currentTarget
    if(active.current!==e.pointerId)return
    const m=el.ownerSVGElement?.getScreenCTM()
    if(!m)return
    const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse())
    move(clamp(coordinate(q.x,q.y),min,max))
  }
  const key=(e:KeyboardEvent<SVGGElement>)=>{
    const dx=e.shiftKey?step*5:step
    const x=({ArrowLeft:value-dx,ArrowDown:value-dx,ArrowRight:value+dx,ArrowUp:value+dx,
      Home:min,End:max,PageDown:value-10*step,PageUp:value+10*step} as Record<string,number>)[e.key]
    if(x===undefined)return
    e.stopPropagation();e.preventDefault();move(clamp(x,min,max))
  }
  return <g role="slider" aria-label={label} aria-valuemin={min} aria-valuemax={max} aria-valuenow={value}
    aria-orientation={axis??'horizontal'} data-chalk-id={id} tabIndex={0}
    style={{touchAction:'none',cursor:cursor??'ew-resize'}} onKeyDown={key}
    onPointerDown={e=>{e.preventDefault();e.stopPropagation();active.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);read(e)}}
    onPointerMove={read} onPointerUp={e=>{if(active.current===e.pointerId){active.current=null;e.currentTarget.releasePointerCapture(e.pointerId)}}}
    onLostPointerCapture={()=>{active.current=null}}>{children}</g>
}
