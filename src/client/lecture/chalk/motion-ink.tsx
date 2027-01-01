import type { PointerEvent as Pointer,ReactNode } from 'react'
import { useRef } from 'react'
import type { XY } from '../../../model/lecture/chalk/motion-calc.js'
import { mag,plus,scale } from '../../../model/lecture/chalk/motion-calc.js'

export const ink='var(--chalk-ink)',muted='var(--chalk-sub)',paper='var(--chalk-paper)'
export const blue='var(--chalk-blue)',green='var(--chalk-green)',hot='var(--chalk-hot)',rule='var(--chalk-line)'
export const fixed=(v:number)=>Number(v.toPrecision(6))
export const point=({x,y}:XY)=>x+','+y
export function textBox(s:string,font=13){return [...s].reduce((a,c)=>a+(c.charCodeAt(0)>255?1:.59),0)*font}
export function limits(points:XY[],w:number,h:number,xPad:number,yPad:number,centre=false) {
  const x=points.map(v=>v.x),y=points.map(v=>v.y)
  const minX=Math.min(...x),minY=Math.min(...y),maxX=Math.max(...x),maxY=Math.max(...y)
  const cx=centre?0:(maxX+minX)/2,cy=centre?0:(maxY+minY)/2
  const sx=centre?2*Math.max(Math.abs(maxX),Math.abs(minX)):maxX-minX
  const sy=centre?2*Math.max(Math.abs(maxY),Math.abs(minY)):maxY-minY
  const z=sx||sy?Math.min((w-xPad*2)/sx,(h-yPad*2)/sy):50
  return {z,screen:(p:XY)=>({x:w/2+(p.x-cx)*z,y:h/2-(p.y-cy)*z}),world:(p:XY)=>({x:(p.x-w/2)/z+cx,y:-(p.y-h/2)/z+cy})}
}

export function Arrow({a,b,c,weight=2,dash,alpha=1}:{a:XY;b:XY;c:string;weight?:number;dash?:string;alpha?:number}){
  const d={x:b.x-a.x,y:b.y-a.y}
  const len=mag(d)
  if(len<.05)return null
  const f=scale(d,Math.min(.75,(4+weight*1.8)/len))
  const end=plus(b,scale(f,-.88))
  const side=scale({x:f.y,y:-f.x},.46)
  return <g opacity={alpha} fill={c}>
    <line x1={a.x} y1={a.y} x2={end.x} y2={end.y} stroke={c} strokeWidth={weight} strokeDasharray={dash} strokeLinecap="round"/>
    <polygon points={[b,plus(end,side),plus(end,scale(side,-1))].map(point).join(' ')}/>
  </g>
}

interface Box {x:number;y:number;w:number;h:number}
/** Set type last. Reserve its own space, and try both sides of the leader before moving it away from the physics. */
export function labels(width:number,height:number,occupied:Box[]=[],size=13) {
  const within=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v))
  const overlaps=(b:Box)=>occupied.some(a=>Math.abs(a.x-b.x)*2<a.w+b.w+7&&Math.abs(a.y-b.y)*2<a.h+b.h+5)
  return (anchor:XY,s:string,c:string,where=0,id?:string)=>{
    const w=textBox(s,size)+6,h=size+4
    let selected:Box|undefined
    for(const r of [15,25,40,57,79,105]) {
      for(const angle of [0,Math.PI/4,-Math.PI/4,Math.PI/2,-Math.PI/2,Math.PI*3/4,-Math.PI*3/4,Math.PI]){
        const heading=where+angle
        const pos={x:within(anchor.x+Math.cos(heading)*(r+w*.52),w/2+2,width-w/2-2),y:within(anchor.y+Math.sin(heading)*r,h/2+2,height-h/2-2),w,h}
        if(Math.abs(pos.x-anchor.x)<w/2+8&&Math.abs(pos.y-anchor.y)<h/2+6)continue
        if(!overlaps(pos)){selected=pos;break}
      }
      if(selected)break
    }
    if(!selected)return null
    occupied.push(selected)
    const {x,y}=selected
    return <g data-chalk-id={id} aria-label={s} pointerEvents="none">
      {Math.hypot(Math.max(Math.abs(x-anchor.x)-w/2,0),Math.abs(y-anchor.y))>23&&
        <line x1={anchor.x} y1={anchor.y} x2={x} y2={y} stroke={c} opacity=".5" strokeDasharray="2 2"/>}
      <text x={x} y={y+size*.34} fill={c} fontSize={size} fontWeight={520} textAnchor="middle" strokeWidth={4}
        strokeLinejoin="round" stroke={paper} paintOrder="stroke">{s}</text>
    </g>
  }
}

interface GripProps {
  id:string; title:string; position:XY; children?:ReactNode
  drag?:((p:XY)=>void)|undefined; focus?:(()=>void)|undefined
}
export function Grip({id,title,position:p,children,drag,focus}:GripProps){
  const anchor=useRef<{initial:XY;point:XY;drag:(to:XY)=>void;moved:boolean}|undefined>(undefined)
  const position=(e:Pointer<SVGCircleElement>)=>{
    const inverse=e.currentTarget.getScreenCTM()?.inverse()
    return inverse?new DOMPoint(e.clientX,e.clientY).matrixTransform(inverse):p
  }
  return <g data-chalk-id={id} aria-label={title}>{children}
    {(drag||focus)&&<circle cx={p.x} cy={p.y} r={17} fill="transparent" style={{touchAction:'none',cursor:drag?'grab':'pointer'}}
      onPointerDown={e=>{
        if(!e.isPrimary)return
        e.currentTarget.setPointerCapture(e.pointerId)
        if(drag)anchor.current={initial:position(e),point:p,drag,moved:false}
      }}
      onPointerMove={e=>{
        const hold=anchor.current
        if(!hold||!e.currentTarget.hasPointerCapture(e.pointerId))return
        const a=position(e)
        if(!hold.moved&&Math.hypot(a.x-hold.initial.x,a.y-hold.initial.y)<2)return
        hold.moved=true
        hold.drag({x:hold.point.x+a.x-hold.initial.x,y:hold.point.y+a.y-hold.initial.y})
      }}
      onPointerUp={()=>{if(!anchor.current?.moved)focus?.();anchor.current=undefined}}
      onPointerCancel={()=>{anchor.current=undefined}}/>}
  </g>
}
