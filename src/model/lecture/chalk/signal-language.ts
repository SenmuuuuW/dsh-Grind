import type { Part } from './types.js'
import { invalid } from './signal-network.js'

export interface Build {
  title:string
  intro:string
  guide:string
  parts:Part[]
  target:string
  example:boolean
  /** Where to inspect, and where to move next. */
  at?:number|undefined
  then?:number|undefined
  guess?:boolean|undefined
  /** An explicit learner conjecture, never a supplied input sample. */
  proposed?:number|undefined
}
export function normal(text:string){
  return text.normalize('NFKC').replace(/[−–]/g,'-').replace(/[、，]/g,',').replace(/[。；]/g,';').trim()
}
export function axis(steps:number,dt?:number):Part{
  return dt===undefined?{id:'axis',kind:'time',steps}:{id:'axis',kind:'time',steps,dt}
}
export const pair=(zh:boolean)=>(a:string,b:string)=>zh?a:b
export const numeric=String.raw`[-+]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?`
export const unitHz=String.raw`(?:[kKMGm]?Hz|[kKMGm]?hz|兆赫(?:兹)?|千赫(?:兹)?|赫(?:兹)?)`
export const unitTime=String.raw`(?:[mμµun]?s(?![a-z])|微秒|毫秒|纳秒|秒)`
export function scale(s='',missing=1):number {
  if(!s)return missing
  if(/^(?:k|K|千)/.test(s))return 1e3
  if(/^(?:M|兆)/.test(s))return 1e6
  if(/^G/.test(s))return 1e9
  if(/^(?:m|毫)/.test(s))return 1e-3
  if(/^(?:[μuµ]|微)/.test(s))return 1e-6
  if(/^(?:n|纳)/.test(s))return 1e-9
  return 1
}
export function unitValues(text:string,unit:string){
  return Array.from(text.matchAll(new RegExp(`(${numeric})\\s*(${unit})`,'g')),m=>Number(m[1])*scale(m[2]))
}
export function pickOnly<T>(vals:T[],what:string):T|undefined{
  if(new Set(vals).size>1)invalid(`${what} 有多组值，需要明确哪一个 / ambiguous values`)
  return vals[0]
}
export function rejectNumbers(value:string) {
  const rest=value.replace(/s\s*[-−]\s*1\b/gi,'')
  if(/\d/.test(rest))invalid('有数值条件未能绑定，请标明每个数对应的量 / unbound numeric condition')
}
export function positive(x:number|undefined,what:string):number{
  if(x===undefined||!Number.isFinite(x)||x<=0)invalid(`${what} 需要正数 / positive value required`)
  return x
}
export function numbers(text:string):number[] {
  const v=text.trim().split(/(?:\s*,\s*|\s+)/)
  if(!v.length||v.some(x=>!new RegExp(`^${numeric}$`).test(x)))invalid('请把样值逐项列成数字 / list numeric samples')
  return v.map(Number)
}
export function examplePrefix(zh:boolean,example:boolean){
  return example?(zh?'举个例子。':'For example, '):''
}
export function uniqueId(parts:Part[],name:string):string{
  const ids=new Set(parts.map(p=>p.id))
  let id=name,i=1
  while(ids.has(id))id=name+String(i++)
  return id
}
