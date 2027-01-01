import { useState } from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'

export function Name({zh,cn,en}:{zh:boolean;cn:string;en:string}){
  return <>{zh?<>{cn} <span lang="en" className="mat-en">{en}</span></>:en}</>
}

interface ScalarProps {
  zh:boolean; value:number; label:string
  min:number; max:number; change:(value:number)=>void
  precision?:number; step?:number; skipZero?:boolean
}
export function Scalar({zh,value,label,min,max,change,precision=0,step=1,skipZero}:ScalarProps) {
  const [draft,set]=useState<string>()
  const parsed=draft===undefined?value:Number(draft)
  const valid=draft===undefined||/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(draft)&&parsed>=min&&parsed<=max&&(!skipZero||parsed!==0)
    &&Math.round(parsed*10**precision)/10**precision===parsed
  function commit() {
    if(valid&&draft!==undefined&&value!==parsed)change(parsed)
    if(valid)set(undefined)
  }
  const adjust=(offset:number)=>{
    const n=Math.round((value+offset)*10**precision)/10**precision
    return skipZero&&n===0?offset:n
  }
  return <span className="mat-quantity">
    <button type="button" aria-label={label+(zh?' 减少':' decrease')} disabled={adjust(-step)<min}
      onClick={()=>{set(undefined);change(adjust(-step))}}>−</button>
    <input type="text" autoComplete="off" aria-label={label} inputMode={min<0?'text':precision?'decimal':'numeric'}
      aria-invalid={!valid} value={draft??value} onFocus={e=>e.currentTarget.select()}
      onChange={e=>set(e.currentTarget.value)} onBlur={commit} onKeyDown={e=>{
        if(e.key==='Escape'){set(undefined);e.stopPropagation()}
        else if(e.key==='Enter'){e.preventDefault();commit()}
        else if(e.key==='ArrowUp'||e.key==='ArrowDown'){
          e.preventDefault()
          const next=adjust(e.key==='ArrowUp'?step:-step)
          if(next>=min&&next<=max){set(undefined);change(next)}
        }
      }}/>
    <button type="button" aria-label={label+(zh?' 增加':' increase')} disabled={adjust(step)>max}
      onClick={()=>{set(undefined);change(adjust(step))}}>+</button>
    {!valid&&<small role="status">{zh?'请填 ':'Use '}{min}…{max}{precision?'':zh?' 的整数':' integer'}{skipZero?zh?'，不含 0':' except 0':''}</small>}
  </span>
}

export function clickKey(onClick:()=>void) {
  return {role:'button',tabIndex:0,onClick,onKeyDown:(e:{key:string;preventDefault:()=>void})=>{
    if(e.key==='Enter'||e.key===' '){e.preventDefault();onClick()}
  }}
}
export type Props=ChalkViewProps

export const common=`
.dt2-matter{--m-ink:var(--chalk-ink);--m-dim:var(--chalk-sub);--m-bg:var(--chalk-paper);
 --m-line:var(--chalk-line);--m-blue:var(--chalk-blue);--m-hot:var(--chalk-hot);--m-good:var(--chalk-green);
 --m-sky:color-mix(in srgb,var(--m-blue) 10%,transparent);--m-wash:color-mix(in srgb,var(--m-ink) 4%,transparent);
 --m-soft:color-mix(in srgb,var(--m-ink) 23%,transparent);
 color:var(--m-ink);line-height:1.45;font-size:14px;font-variant-numeric:tabular-nums;
 position:relative;container-type:inline-size;text-align:start;margin:auto;inline-size:100%;min-inline-size:0;max-width:830px;
 overflow-wrap:anywhere;padding:3px 0;isolation:isolate}
.dt2-matter *{box-sizing:border-box}
.dt2-matter button,.dt2-matter select,.dt2-matter input{margin:0;font:inherit;letter-spacing:normal;min-width:0;color:inherit}
.dt2-matter button,.dt2-matter select{background:none;border:1px solid transparent;cursor:pointer;padding:5px 8px;
 border-radius:7px;line-height:1.32;min-height:34px;touch-action:manipulation;box-shadow:none}
.dt2-matter button:hover{background:var(--m-sky)}
.dt2-matter button:disabled{opacity:.4;cursor:default}
.dt2-matter :is(button,input,select,[tabindex="0"]):focus-visible{outline:2px solid var(--m-blue);outline-offset:1px}
.dt2-matter [aria-pressed="true"],.dt2-matter .mat-btn{color:var(--m-blue);background:var(--m-sky)}
.dt2-matter svg{display:block;max-width:100%;overflow:visible}
.dt2-matter small,.dt2-matter .mat-en,.dt2-matter .mat-note{font-size:12px;color:var(--m-dim);font-weight:450}
.dt2-matter .mat-en{margin-inline-start:.2em}
.dt2-matter .mat-note{text-align:center;margin-top:6px}
.dt2-matter .mat-editor{display:flex;align-items:center;justify-content:center;gap:7px 13px;flex-wrap:wrap;
 border-block-start:1px solid var(--m-line);padding:12px 0 4px;margin-top:12px;font-size:14px}
.dt2-matter .mat-editor label{display:flex;flex-wrap:wrap;align-items:center;gap:6px;justify-content:center}
.dt2-matter .mat-editor :is(select,input){background:var(--m-bg);border:1px solid var(--m-line);padding:5px;
 min-height:36px;border-radius:6px}
.dt2-matter .mat-quantity{display:inline-grid;grid-template-columns:36px minmax(54px,auto) 36px;align-items:center;
 line-height:1.3;max-width:100%;background:var(--m-wash);border-radius:7px;font-weight:550}
.dt2-matter .mat-quantity input{text-align:center;width:6.5em;max-width:100%;border-color:transparent}
.dt2-matter .mat-quantity button{font-size:18px;color:var(--m-blue)}
.dt2-matter .mat-quantity small{grid-column:1/-1;color:var(--m-hot);text-align:center}
.dt2-matter input[aria-invalid="true"]{outline:1px solid var(--m-hot)}
.dt2-matter .mat-strip{display:flex;flex-wrap:wrap;align-items:baseline;justify-content:center;gap:4px 11px;color:var(--m-dim);font-size:13px}
.dt2-matter .mat-strip strong{color:var(--m-ink);font-size:16px;font-weight:600}
@container (width < 450px){
 .dt2-matter .mat-editor{gap:6px;font-size:13px}
 .dt2-matter .mat-quantity{grid-template-columns:36px minmax(48px,1fr) 36px}
 .dt2-matter .mat-quantity input{width:5.9em}
 .dt2-matter .mat-strip{gap:5px 9px}
}
`
