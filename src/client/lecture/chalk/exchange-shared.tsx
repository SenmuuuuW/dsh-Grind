import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, PointerEvent } from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import type { Frame, Schedule } from '../../../model/lecture/chalk/exchange-model.js'
import type { Patch } from '../../../model/lecture/chalk/exchange-change.js'

export interface Props extends ChalkViewProps {
  a:Schedule
  f:Frame
  width:number
  src:number
  dst:number
  selected:number
  select:(i:number,j:number)=>void
  choose:(i:number)=>void
  apply:(p:Patch)=>void
}
export const ink='var(--ex-ink)',dim='var(--ex-dim)',paper='var(--ex-paper)',hair='var(--ex-hair)'
export const blue='var(--ex-blue)',orange='var(--ex-hot)',green='var(--ex-green)'
const colors=[blue,orange,green,'var(--ex-purple)','var(--ex-ocean)','var(--ex-gold)','var(--ex-pink)',dim]
export const color=(i:number)=>colors[i]??ink
export function shortName(s:string,pixels:number,font=13){
  let n=0,result=''
  for(const c of s){
    n+=font*(c.charCodeAt(0)>255?1.04:/[MW%@]/.test(c)?.9:.62)
    if(n>pixels-4)return [...result].slice(0,-1).join('')+'…'
    result+=c
  }
  return result
}
export function useWidth(narrow:boolean){
  const host=useRef<HTMLDivElement>(null)
  const [measured,set]=useState(0)
  useEffect(()=>{
    const el=host.current
    if(!el||typeof ResizeObserver==='undefined')return
    const observe=new ResizeObserver(([entry])=>set(Math.floor(entry!.contentRect.width)))
    observe.observe(el)
    return ()=>observe.disconnect()
  },[])
  return {host,width:Math.max(248,measured||(narrow?314:630))}
}
export function activate(onClick:()=>void){
  return {role:'button',tabIndex:0,onClick,onKeyDown:(e:KeyboardEvent<SVGElement>)=>{
    if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();onClick()}
  }}
}
export function slider(lo:number,hi:number,current:number,step:number,label:string,describe:string,
  change:(v:number)=>void,x0:number,x1:number,width:number){
  const move=(e:PointerEvent<SVGSVGElement>)=>{
    const b=e.currentTarget.getBoundingClientRect()
    const t=((e.clientX-b.left)*width/b.width-x0)/(x1-x0)
    const v=lo+Math.max(0,Math.min(1,t))*(hi-lo)
    change(v)
  }
  return {role:'slider',tabIndex:0,'aria-label':label,'aria-valuemin':lo,'aria-valuemax':hi,
    'aria-valuenow':current,'aria-valuetext':describe,
    onPointerDown:(e:PointerEvent<SVGSVGElement>)=>{
      if(e.button!==0)return
      e.preventDefault();e.stopPropagation();e.currentTarget.setPointerCapture(e.pointerId);move(e)
    },
    onPointerMove:(e:PointerEvent<SVGSVGElement>)=>{if(e.currentTarget.hasPointerCapture(e.pointerId))move(e)},
    onKeyDown:(e:KeyboardEvent<SVGSVGElement>)=>{
      const next=e.key==='Home'?lo:e.key==='End'?hi:e.key==='ArrowLeft'||e.key==='ArrowDown'?current-step:
        e.key==='ArrowRight'||e.key==='ArrowUp'?current+step:undefined
      if(next!==undefined){e.preventDefault();e.stopPropagation();change(Math.max(lo,Math.min(hi,next)))}
    }}
}
export const theme=`
.dt2-exchange{--ex-ink:var(--chalk-ink);--ex-dim:var(--chalk-sub);--ex-paper:var(--chalk-paper);
 --ex-blue:var(--chalk-blue);--ex-hot:var(--chalk-hot);--ex-green:var(--chalk-green);
 --ex-purple:color-mix(in srgb,var(--ex-blue) 55%,var(--ex-hot));
 --ex-ocean:color-mix(in srgb,var(--ex-blue) 55%,var(--ex-green));
 --ex-gold:color-mix(in srgb,var(--ex-hot) 62%,var(--ex-green));
 --ex-pink:color-mix(in srgb,var(--ex-hot) 75%,var(--ex-blue));
 --ex-hair:var(--chalk-line);--ex-fill:color-mix(in srgb,var(--ex-blue) 9%,transparent);
 --ex-wash:color-mix(in srgb,var(--ex-ink) 4.5%,transparent);
 max-width:820px;min-width:0;margin-inline:auto;color:var(--ex-ink);font:inherit;
 font-size:14px;line-height:1.5;text-align:center;font-variant-numeric:tabular-nums;
 container-type:inline-size;overflow-wrap:anywhere;}
.dt2-exchange *{box-sizing:border-box}
.dt2-exchange button,.dt2-exchange select,.dt2-exchange input{font:inherit;font-size:14px;color:inherit;margin:0;
 line-height:1.3;border-radius:7px;min-width:0;max-width:100%;padding:6px 9px;background:var(--ex-wash);
 border:1px solid transparent;box-shadow:none}
.dt2-exchange button,.dt2-exchange select,.dt2-exchange [role=button]{cursor:pointer;touch-action:manipulation}
.dt2-exchange button[aria-pressed=true],.dt2-exchange button:hover{color:var(--ex-blue);background:var(--ex-fill)}
.dt2-exchange button[aria-pressed=true]{border-color:color-mix(in srgb,var(--ex-blue) 35%,transparent)}
.dt2-exchange button:disabled{opacity:.52;cursor:default}
.dt2-exchange :focus-visible{outline:2px solid var(--ex-blue);outline-offset:1px}
.dt2-exchange svg{vertical-align:top;max-width:100%;overflow:visible}
.dt2-exchange svg[role=slider]{touch-action:none;cursor:ew-resize;user-select:none}
.dt2-exchange text{font-family:inherit;pointer-events:none;user-select:none;font-variant-numeric:tabular-nums}
.dt2-exchange .ex-row{display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap}
.dt2-exchange .ex-label{color:var(--ex-dim);font-size:12px;line-height:1.45}
.dt2-exchange .ex-read{font-size:14px;font-weight:540;color:var(--ex-ink);line-height:1.45;margin:5px 0}
.dt2-exchange .ex-strip{min-width:0;max-width:100%;overflow-x:auto;margin:5px auto;padding:2px}
.dt2-exchange table{display:table;table-layout:auto;width:auto;max-width:none;min-width:min(75%,320px);
 margin-inline:auto;border-spacing:2px;border-collapse:separate;text-align:center;color:var(--ex-ink)}
.dt2-exchange :is(tbody,tr,th,td,thead){text-align:center;font-size:13px;font-weight:450;
 color:var(--ex-ink);background:transparent;border:none;box-shadow:none;margin:0;padding:0;vertical-align:middle}
.dt2-exchange table th:first-child{position:sticky;left:0;background:var(--ex-paper);z-index:1}
.dt2-exchange table th{max-width:160px}
.dt2-exchange table button{padding:5px 7px;min-height:34px;width:100%;background:transparent;font-size:13px}
.dt2-exchange table td button{white-space:nowrap;min-width:51px}
.dt2-exchange table td button:disabled{cursor:default;opacity:1}
.dt2-exchange table button.ex-self{color:var(--ex-dim);background:var(--ex-wash)}
.dt2-exchange .ex-foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:5px;margin-top:5px}
.dt2-exchange .ex-link{padding:4px 7px;font-size:13px;color:var(--ex-blue);background:transparent}
.dt2-exchange .ex-dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin:0 5px 1px 0}
.dt2-exchange .ex-variant{font-size:13px}
.dt2-exchange .ex-filter{overflow-x:auto;max-width:100%;white-space:nowrap}
.dt2-exchange .ex-select{padding:3px 7px;border-radius:5px;background:transparent;font-size:13px}
.dt2-exchange .ex-advance{width:100%;margin:6px auto 4px}
.dt2-exchange .ex-advance button{padding:4px 9px;font-size:13px;min-height:32px}
.dt2-exchange .ex-advance strong{min-width:65px;font-weight:570;font-size:14px}
.dt2-exchange .ex-error{color:var(--ex-hot);font-size:13px;line-height:1.5;margin-top:7px}
@container(max-width:405px){.dt2-exchange table button{padding:5px 4px;font-size:13px}
.dt2-exchange .ex-read{font-size:13px}
.dt2-exchange .ex-row{gap:4px}}
`
