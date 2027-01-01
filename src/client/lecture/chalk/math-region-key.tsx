import type { Operation } from '../../../model/lecture/chalk/math-curves.js'
import { numberStr as n } from '../../../model/lecture/chalk/math-expression.js'
import { color, dash, mix, sub } from './math-grid.js'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'

import { pointName, roots, type RegionKey } from '../../../model/lecture/chalk/math-region-key.js'
export { bandName, pointName, compareKeys, type RegionKey } from '../../../model/lecture/chalk/math-region-key.js'

export const bandInk=(key:RegionKey)=>color(key.serial)
export const bandPattern=(key:RegionKey)=>'band'+key.index

export function BandPatterns({keys,prefix}:{keys:Map<Operation,RegionKey>;prefix:string}){
  return <>{[...keys.entries()].map(([m,k])=>{
    if(!m.region?.shown)return null
    const c=bandInk(k),pitch=k.index%2?5.5:7
    return <pattern id={prefix+bandPattern(k)} key={k.index} width={pitch} height={pitch}
      patternTransform={'rotate('+[-32,35,-57,58][k.index%4]+')'} patternUnits="userSpaceOnUse">
      <rect width={pitch} height={pitch} fill={mix(c,k.index%2?22:12)}/>
      <path d={'M1 0V'+pitch} stroke={mix(c,54)} strokeWidth={1.4}/>
    </pattern>
  })}</>
}
export function Sample({use}:{use:RegionKey}){
  return <svg width="21" height="9" aria-hidden style={{flexShrink:0}}>
    <path d="M1 4.5h19" stroke={bandInk(use)} strokeWidth={2.4} strokeLinecap="round" strokeDasharray={dash(use.serial)}/>
  </svg>
}
/** Keep enough digits for close intersections. */
function coordinate(x:number,others:number[]){
  for(const digits of [6,9,12,15,17]){
    const value=n(x,digits)
    if(!others.some(y=>x!==y&&n(y,digits)===value))return value
  }
  return String(x)
}
export function PointList({m,use,p}:{m:Operation;use:RegionKey;p:ChalkViewProps}){
  const xs=roots(m),ys=xs.map(x=>m.g?m.f.fn(x):0)
  return <div data-chalk-id={m.part.id} onClick={e=>{e.stopPropagation();p.pick?.(m.part.id)}}
    style={{display:'flex',fontSize:13,gap:'2px 12px',flexWrap:'wrap',alignItems:'baseline',color:sub}}>
    {xs.map((x,i)=><span key={i} style={{overflowWrap:'anywhere'}}>
      <b style={{color:bandInk(use),fontWeight:580}}>{pointName(use,i)}</b>{' ('+coordinate(x,xs)+', '+n(ys[i]!)+')'}
    </span>)}
  </div>
}
