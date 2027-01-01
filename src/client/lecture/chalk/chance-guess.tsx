import { useRef, type PointerEvent } from 'react'
import type { SpaceProps } from './chance-space.js'
import { askLabel } from '../../../model/lecture/chalk/chance-report.js'

export function Guess({a,zh,predict,guess,hidden}:SpaceProps){
  const active=useRef<number|undefined>(undefined)
  if(!hidden||!predict||a.issue||a.op==='independent')return null
  const send=(v:number)=>predict(Math.max(0,Math.min(100,Math.round(10*v)/10)))
  const drag=(e:PointerEvent<HTMLDivElement>)=>{
    if(e.pointerId!==active.current)return
    const rect=e.currentTarget.getBoundingClientRect()
    if(rect.width>0)send(100*(e.clientX-rect.left)/rect.width)
  }
  const hint=zh?'在横条上标一个比例':'Place your estimate on the bar'
  return <div className="ch-guess">
    <div className="ch-pair"><span>{hint}</span><b className="ch-red">{guess===undefined?'':guess+'%'}</b></div>
    <div role="slider" tabIndex={0} aria-label={askLabel(a,zh)} aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={guess??50} aria-valuetext={guess===undefined?zh?'还没标，方向键从中间开始':'Unset. Arrow keys start from the middle.':guess+'%'}
      className="ch-track"
      onPointerDown={e=>{
        if(e.button!==0||active.current!==undefined)return
        active.current=e.pointerId
        e.currentTarget.setPointerCapture(e.pointerId)
        e.currentTarget.focus({preventScroll:true})
        e.stopPropagation();drag(e)
      }}
      onPointerMove={e=>{if(active.current===e.pointerId){drag(e);e.stopPropagation()}}}
      onPointerUp={e=>{if(active.current===e.pointerId){drag(e);active.current=undefined;e.stopPropagation()}}}
      onLostPointerCapture={()=>active.current=undefined}
      onPointerCancel={()=>active.current=undefined}
      onKeyDown={e=>{
        const x=guess??50,delta=e.shiftKey?0.1:1
        const values:Record<string,number>={ArrowRight:x+delta,ArrowUp:x+delta,ArrowLeft:x-delta,ArrowDown:x-delta,
          Home:0,End:100,PageUp:x+10,PageDown:x-10}
        if(Object.hasOwn(values,e.key)){e.preventDefault();e.stopPropagation();send(values[e.key]!)}
      }}>
      <div className="rail">{guess!==undefined&&<div className="fill" style={{width:guess+'%'}}/>}</div>
      {guess!==undefined&&<span className="thumb" style={{left:guess+'%'}}/>}
    </div>
    <div className="scale">{[0,25,50,75,100].map(n=><span key={n}>{n}%</span>)}</div>
  </div>
}
