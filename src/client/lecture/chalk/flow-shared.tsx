import {useEffect, useId, useRef, useState, type KeyboardEvent} from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import type { Schedule, Frame } from '../../../model/lecture/chalk/flow-sim.js'
import type { Patch } from '../../../model/lecture/chalk/flow-change.js'

export interface Props extends ChalkViewProps {
  a:Schedule
  f:Frame
  width:number
  station:string
  batch:string
  selected:number
  setStation:(id:string)=>void
  setBatch:(id:string)=>void
  choose:(n:number)=>void
  apply:(p:Patch,frame?:'end'|'now')=>void
}
export const clip=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(v,hi))
export const accent=(group:number)=>['var(--fl-blue)','var(--fl-teal)','var(--fl-amber)','var(--fl-ink)'][group%4]!
export const useMarker=()=>useId().replace(/\W/g,'')
export function useWidth(narrow:boolean) {
  const host=useRef<HTMLDivElement>(null)
  const [width,setWidth]=useState(narrow?320:620)
  useEffect(()=>{
    const el=host.current
    if(!el)return
    const measure=()=>setWidth(Math.max(215,Math.floor(el.clientWidth)))
    measure()
    if(typeof ResizeObserver==='undefined')return
    const r=new ResizeObserver(measure)
    r.observe(el)
    return ()=>r.disconnect()
  },[])
  return {host,width}
}
export function activate(proc:()=>void){
  return {role:'button',tabIndex:0,onClick:proc,onKeyDown:(e:KeyboardEvent<SVGElement>)=>{
    if(e.key===' '||e.key==='Enter'){e.preventDefault();e.stopPropagation();proc()}
  }}
}
export function shorten(label:string,max:number) {
  let n=0,val=''
  for(const ch of label){
    n+=ch.charCodeAt(0)>255?1:.59
    if(n>max)return val+'…'
    val+=ch
  }
  return val
}
export const skin=`
.dt2-flow{--fl-ink:var(--chalk-ink);--fl-dim:var(--chalk-sub);--fl-paper:var(--chalk-paper);--fl-line:var(--chalk-line);
 --fl-blue:var(--chalk-blue);--fl-hot:var(--chalk-hot);--fl-teal:var(--chalk-green);--fl-amber:var(--chalk-hot);
 --fl-sky:color-mix(in srgb,var(--fl-blue) 10%,transparent);
 --fl-wash:color-mix(in srgb,var(--fl-ink) 4%,transparent);--fl-hair:color-mix(in srgb,var(--fl-ink) 19%,transparent);
 width:100%;max-width:880px;min-width:0;margin-inline:auto;container-type:inline-size;
 font:inherit;font-size:14px;font-variant-numeric:tabular-nums;color:var(--fl-ink);line-height:1.45;
 text-align:start;overflow-wrap:anywhere;isolation:isolate}
.dt2-flow *{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
.dt2-flow button,.dt2-flow input,.dt2-flow select{margin:0;font:inherit;min-width:0;color:inherit;letter-spacing:normal}
.dt2-flow button,.dt2-flow select{appearance:auto;background:transparent;color:inherit;cursor:pointer;
 padding:5px 8px;min-height:34px;border:1px solid transparent;line-height:1.3;border-radius:7px;touch-action:manipulation;box-shadow:none}
.dt2-flow button:hover,.dt2-flow button[aria-pressed="true"],.dt2-flow button.fl-btn{color:var(--fl-blue);background:var(--fl-sky)}
.dt2-flow button:disabled{opacity:.55;cursor:default}
.dt2-flow :is(button,input,select,[tabindex],summary):focus-visible{outline:2px solid var(--fl-blue);outline-offset:1px}
.dt2-flow small,.dt2-flow .fl-note{font-size:12px;color:var(--fl-dim);font-weight:450}
.dt2-flow svg{display:block;font-family:inherit;max-width:100%;user-select:none;overflow:visible}
.dt2-flow svg [role="button"]{cursor:pointer}
.dt2-flow svg text{fill:var(--fl-ink);font-family:inherit;font-size:13px;font-weight:500}
.dt2-flow .fl-wrap{overflow-x:auto;overflow-y:hidden;max-width:100%;scrollbar-width:thin;overscroll-behavior:contain}
.dt2-flow .fl-wrap svg{max-width:none}
.dt2-flow .fl-orders{display:flex;flex-direction:column;align-items:stretch;gap:2px}
.dt2-flow .fl-orders button{display:flex;align-items:baseline;gap:3px 8px;text-align:start;flex-wrap:wrap;
 font-size:13px;padding:4px 6px;justify-content:center;min-height:28px}
.dt2-flow .fl-orders b{font-weight:600}
.dt2-flow .fl-orders .fl-route{letter-spacing:.02em;font-size:13px}
.dt2-flow .fl-orders .fl-route::first-letter{font-weight:600}
.dt2-flow .fl-status{display:flex;justify-content:center;gap:4px 13px;align-items:baseline;flex-wrap:wrap;
 color:var(--fl-dim);font-size:13px;padding:6px 4px}
.dt2-flow .fl-status b{font-weight:610;color:var(--fl-ink)}
.dt2-flow .fl-note{margin:5px 0;text-align:center}
.dt2-flow .fl-status .fl-done{color:var(--fl-teal)}
.dt2-flow .fl-error{color:var(--fl-hot);font-size:13px;text-align:center;padding-top:5px}
.dt2-flow .fl-visit{margin:7px auto 0;text-align:center;font-size:13px;color:var(--fl-dim)}
.dt2-flow .fl-visit b{color:var(--fl-blue);font-weight:600}
.dt2-flow .fl-deliveries{display:flex;align-items:center;gap:3px;overflow-x:auto;scrollbar-width:thin;padding:3px 2px}
.dt2-flow .fl-deliveries>*{flex-shrink:0}
.dt2-flow .fl-deliveries button{font-size:13px;padding:4px 7px;min-height:30px}
.dt2-flow .fl-deliveries button b{font-weight:580}
@container (width < 450px) {
 .dt2-flow .fl-orders button{font-size:13px;padding-inline:2px}
 .dt2-flow .fl-status{gap:3px 8px;font-size:12px}
}
`
