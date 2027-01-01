import type { Part } from './types.js'
import { fail, read, type Mass } from './chance-mass.js'

export type Mode='uniform'|'weight'|'count'|'joint'|'tree'|'pair'|'draw'
export type Operation='event'|'conditional'|'joint'|'union'|'independent'
export type Flag=boolean|undefined
export interface Label {id:string;name:string}
export interface Atom extends Label {
  mass:Mass
  part:string
  row?:number
  col?:number
}
export interface Event extends Label {kind:'row'|'col'|'point'|'event';mask:Flag[]}
export interface Branch extends Label {prior:Mass;rates:Mass[];units?:Mass[]|undefined}
export interface Binary {
  id:string
  a:Label
  b:Label
  pa:Mass|undefined
  pb:Mass|undefined
  both:Mass
  kind:'both'|'aGivenB'|'bGivenA'|'independent'
  supplied:Mass|undefined
}
export interface Space {
  mode:Mode
  atoms:Atom[]
  events:Event[]
  rows:Label[]
  cols:Label[]
  branches:Branch[]
  draw?:{id:string;replace:boolean;stock:Mass[];indices:number[];population:Mass}
  pair?:Binary
}
export function nameOf(p:Part):Label {
  const s=p.name??p.id
  if(typeof s!=='string'||!s.trim()||s.length>32)fail(p.id+' 请用 1–32 字命名。Use a name of 1–32 characters.')
  return {id:p.id,name:s.trim()}
}
export function list(raw:unknown,count:number,id:string,mode:'count'|'probability'='probability') {
  if(!Array.isArray(raw)||raw.length!==count)fail(id+' 需要 '+count+' 个值，次序和列相同。Supply one entry for each column.')
  return raw.map((v,i)=>read(v,id+'['+i+']',mode))
}
export function distinct(items:Label[]) {
  if(new Set(items.map(t=>t.name)).size!==items.length)fail('同组内不能重名。Choose distinct labels within each group.')
}
export const exists=(t:unknown)=>t!==undefined
export function oneOf(p:Part,fields:string[]){
  const use=fields.filter(f=>exists(p[f]))
  if(use.length!==1)fail(p.id+' 只选一种写法。Choose one of '+fields.join(', ')+'.')
  return use[0]!
}
