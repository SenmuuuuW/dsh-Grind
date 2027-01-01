import { readable } from './readable.js'
import type { Chalk, Part } from './types.js'

export const pair=(zh:boolean)=>(a:string,b:string)=>zh?a:b
export const fmt=(x:number,sig?:number)=>String(sig?+x.toPrecision(sig):readable(x))
export function percent(p:number,decimals=2,strict=false){
  const step=10**-decimals
  const x=+(100*p).toFixed(decimals)
  if(!x&&(p>0||strict))return '<'+step+'%'
  if(x===100&&(p<1||strict))return '>'+fmt(100-step,8)+'%'
  return x+'%'
}
export function invalid(s:string):never{throw new Error(s)}
export function num(p:Part,key:string,d?:number):number{
  const x=p[key]===undefined?d:p[key]
  if(typeof x!=='number'||!Number.isFinite(x))invalid(`${p.id}.${key} 请填有限数 / finite number required`)
  return x
}
export function limit(p:Part,key:string,min:number,max:number,d?:number,integer=false){
  const x=num(p,key,d)
  if(x<min||x>max||integer&&!Number.isInteger(x))
    invalid(`${p.id}.${key} ${integer?'需要整数 / integer ':''}${min} … ${max}`)
  return x
}
export function word(p:Part,key:string,choices:readonly string[],d?:string):string{
  const x=p[key]===undefined?d:p[key]
  if(typeof x!=='string'||!choices.includes(x))invalid(`${p.id}.${key} 请用 / use ${choices.join(', ')}`)
  return x
}
export function checkParts(s:Chalk,fields:Record<string,string>){
  const ids=new Set<string>()
  for(const p of s.parts){
    if(!/^[\p{L}\p{N}_-]{1,32}$/u.test(p.id)||ids.has(p.id))invalid('请使用不同的有效元件名 / use distinct part ids')
    ids.add(p.id)
    if(!Object.hasOwn(fields,p.kind))invalid(`${p.id}：当前系统不支持 / cannot combine ${p.kind}`)
    const keys=new Set(['id','kind',...fields[p.kind]!.split(' ')])
    for(const k of Object.keys(p))if(!keys.has(k))invalid(`${p.id} 未定义该参数 / unsupported ${k}`)
  }
}
export function frame(s:Chalk,end:number):number{
  const at=s.at??end
  if(!Number.isInteger(at)||at<0||at>end)invalid(`at 超过过程范围 / outside 0–${end}`)
  return at
}
export const boltzmann=1.380649e-23,charge=1.602176634e-19,planck=6.62607015e-34
const avogadro=6.02214076e23,c0=299792458
/** E/k_B in kelvin per listed unit. ε uses reduced variables E/ε and k_B T/ε. */
export const units=new Map([
  ['K',1],['ε',1],['J',1/boltzmann],['eV',charge/boltzmann],['meV',charge/boltzmann/1000],
  ['keV',1000*charge/boltzmann],['MeV',1e6*charge/boltzmann],
  ['μeV',charge/boltzmann/1e6],['kJ/mol',1000/(avogadro*boltzmann)],['J/mol',1/(avogadro*boltzmann)],
  ['GHz',planck*1e9/boltzmann],['cm-1',100*c0*planck/boltzmann],
])
export function energyLabel(unit:string):string{
  return unit==='K'?'E/k_B · K':unit==='ε'?'E/ε':unit==='cm-1'?'E/(hc) · cm⁻¹':
    unit==='GHz'?'E/h · GHz':'E · '+unit
}
export function thermalLabel(unit:string,t:number){
  return unit==='ε'?`k_BT/ε = ${fmt(t)}`:`T = ${fmt(t)} K`
}
export function energy(x:number,u:string,mean=false){
  const symbol=mean?'⟨E⟩':'E'
  if(u==='ε')return `${symbol}/ε = ${fmt(x)}`
  if(u==='K')return `${symbol}/k_B = ${fmt(x)} K`
  if(u==='GHz')return `${symbol}/h = ${fmt(x)} GHz`
  if(u==='cm-1')return `${symbol}/(hc) = ${fmt(x)} cm⁻¹`
  return `${symbol} = ${fmt(x)} ${u}`
}
