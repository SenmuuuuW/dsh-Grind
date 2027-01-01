import type { Part } from './types.js'
import { invalid } from './quantum-base.js'

export interface Lesson {
  parts:Part[]
  target:string
  title:string
  intro:string
  example:boolean
  guess?:boolean|undefined
  /** The implicit zero of energy is a choice, not an assertion about an absolute value. */
  relative?:boolean|undefined
}
export function normal(s:string){
  return s.normalize('NFKC').replace(/[−–—]/g,'-').replace(/[⁄／]/g,'/').replace(/[，、]/g,',')
    .replace(/[。；]/g,';').replace(/µ/g,'μ').replace(/ϵ/g,'ε').replace(/\\(?:varepsilon|epsilon)/gi,'ε')
    .replace(/\\pi/g,'π').replace(/k\s*_?\s*[Bb]\b/g,'kB').replace(/k_B/g,'kB')
    .replace(/\\(?:left|right)/g,'').replace(/[$]/g,'').trim()
}
export const numeric=String.raw`[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?`
export const equals=String.raw`\s*(?:(?:分别)?(?:等于|为|是|取|有)|=|:|are|is|of)?\s*`
const cn:Record<string,number>={'一':1,'二':2,'两':2,'三':3,'四':4,'五':5,'六':6,'七':7,'八':8,'九':9,'十':10}
export const ordinal=(s:string)=>cn[s]??Number(s)
export function reject(value:string){
  if(/\d|π|ε|Δ|[+-][xyz]\b/i.test(value))
    invalid('有条件未能对应，请标出各数值、单位和操作 / unresolved input, unit or operation')
}
export function fresh(parts:Part[],prefix:string){
  let i=1
  const ids=new Set(parts.map(p=>p.id))
  while(ids.has(prefix+i))i++
  return prefix+i
}
export function equal(a:number,b:number):boolean{
  return a===b||Math.abs(a-b)<=Math.max(Math.abs(a),Math.abs(b))*1e-10
}
