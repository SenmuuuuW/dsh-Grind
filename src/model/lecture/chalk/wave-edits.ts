import type { Chalk, Change, Part, Revise } from './types.js'
import { bad, clamp, finite, match, tau } from './wave-units.js'
import { read, timeAt, type Field, type Source } from './wave-field.js'
import { nameSource, unused } from './wave-assign.js'
import type { Numeric } from './wave-given.js'

export type Edit=Omit<Revise,'type'|'target'>
export function preview(s:Chalk,c:Edit):Chalk{
  const parts=s.parts.filter(p=>!c.drop?.includes(p.id)).map(p=>({...p,...c.set?.find(v=>v.id===p.id)}))
  return {...s,title:c.title??s.title,parts:parts.concat(c.add??[]),at:c.at??s.at,vars:c.vars??s.vars,focus:c.focus??s.focus}
}
export function resolved(s:Chalk):Chalk{
  if(!s.vars?.length)return s
  const refs=new Map(s.vars.map(v=>['$'+v.name,v.value]))
  return {...s,parts:s.parts.map(p=>{
    const q={...p}
    for(const [key,v] of Object.entries(p))if(typeof v==='string'&&refs.has(v))q[key]=refs.get(v)!
    return q
  })}
}
export function bind(s:Chalk,c:Edit){
  if(!s.vars?.length||!c.set)return c
  const vars=s.vars.map(v=>({...v}))
  const assigned=new Map<string,number>()
  const set:Change[]=[]
  for(const item of c.set){
    const v={...item},raw=s.parts.find(p=>p.id===item.id)
    for(const [name,value] of Object.entries(v)){
      const ref=raw?.[name]
      if(typeof value!=='number'||typeof ref!=='string'||!ref.startsWith('$'))continue
      const knob=vars.find(x=>'$'+x.name===ref)
      if(!knob||value<knob.min||value>knob.max)bad(`${ref} 超出可调范围 / value outside variable range`)
      if(assigned.has(ref)&&assigned.get(ref)!==value)bad(`${ref} 收到两个不同的新值 / conflicting changes`)
      knob.value=value
      assigned.set(ref,value)
      delete v[name]
    }
    if(Object.keys(v).length>1)set.push(v)
  }
  return assigned.size?{...c,vars,set:set.length?set:undefined}:c
}
export function combine(...changes:Edit[]){
  const merged:Edit={}
  const map=new Map<string,Change>()
  const added:Part[]=[],drop:string[]=[]
  for(const change of changes){
    if(change.at!==undefined)merged.at=change.at
    if(change.focus)merged.focus=change.focus
    added.push(...change.add??[])
    drop.push(...change.drop??[])
    for(const p of change.set??[])map.set(p.id,{...map.get(p.id),...p})
  }
  for(const p of added)if(map.has(p.id)){
    Object.assign(p,map.get(p.id))
    map.delete(p.id)
  }
  if(added.length)merged.add=added
  if(drop.length)merged.drop=drop
  if(map.size)merged.set=Array.from(map.values())
  return merged
}
function partIds(n:Field){return [...n.sources,...n.probes,...n.medium?[n.medium]:[]].map(p=>p.id)}
function medium(n:Field,fields:Omit<Change,'id'>):Edit{
  return n.medium?{set:[{id:n.medium.id,...fields}]}:{add:[{id:unused(partIds(n),'M'),kind:'medium',...fields}]}
}
export function seek(n:Field,t:number):Edit{
  return {...medium(n,{start:t}),at:0}
}
export function move(n:Field,x:number,which=n.point.id):Edit{
  if(n.local)bad('单点信号没有空间坐标 / local traces have no position')
  const id=which||unused(partIds(n),'P')
  const exists=n.probes.some(p=>p.id===id)
  const change:Edit=exists?{set:[{id,x}]}:{add:[{id,kind:'probe',x}]}
  return {...change,focus:[id,n.selected.id]}
}
export function snapshotWindow(n:Field,x:number):Edit{
  const pin=move(n,clamp(x,n.from,n.to))
  if(n.medium?.from!==undefined)return pin
  const center=(n.from+n.to)/2
  return combine(pin,medium(n,{center}))
}
export function clone(n:Field,w:Source,opposite:boolean,id=nameSource(partIds(n))):Edit{
  const next:Part={...w.part,id}
  if(opposite){
    if(n.local)bad('单点信号没有传播方向 / a local trace has no propagation direction')
    next.direction=w.sign===1?'left':'right'
  }
  return {add:[next],focus:[id,...n.point.id?[n.point.id]:[]]}
}
export function modify(n:Field,w:Source,key:Numeric,value:number):Edit{
  const p=w.part
  if(!finite(value))bad('请输入有限数值 / finite numbers required')
  if(!w.sign&&['origin','speed','wavelength'].includes(key))bad('单点信号不能调传播条件 / no propagation in local mode')
  if(key==='speed'&&n.medium?.speed!==undefined){
    if(p.speed!==undefined)bad('共用波速和单独波速重复，请保留一处 / use one speed control')
    return medium(n,{speed:value})
  }
  const set=(fields:Omit<Change,'id'>):Edit=>({set:[{id:w.id,...fields}]})
  if(key==='hz'){
    if(p.omega!==undefined)return set({omega:value*tau})
    if(p.period!==undefined)return set({period:1/value})
    if(p.frequency!==undefined)return set({frequency:value})
    if(p.hz===undefined&&w.speed>0)return modify(n,w,'wavelength',w.speed/value)
  }
  if(key==='wavelength'){
    if(p.lambda!==undefined)return set({lambda:value})
    if(p.k!==undefined)return set({k:tau/value})
    if(p.wavelength===undefined&&w.speed>0)return modify(n,w,'hz',w.speed/value)
  }
  if(key==='speed'&&p.speed===undefined)return modify(n,w,'wavelength',value/w.hz)
  return set({[key]:value})
}
/** Keep the crosshair at the same physical instant when the auto-scaled time window changes. */
export function sync(s:Chalk,c:Edit){
  const n=read(s),next=read(preview(s,c))
  if(n.medium?.duration!==undefined||match(n.duration,next.duration)||next.start!==n.start||c.at!==undefined||!next.at)return c
  return combine(c,medium(n,{start:timeAt(n)-next.duration*next.at/next.end}))
}
