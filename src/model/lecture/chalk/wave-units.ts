/** Physical lengths are in m, frequencies in Hz, times in s. A relative scale is explicitly labelled. */
import { readable } from './readable.js'
export const tau=2*Math.PI
export const units=new Map([['m',1],['cm',1e-2],['mm',1e-3],['μm',1e-6],['nm',1e-9],['relative',1]])
export const say=(zh:boolean)=>(cn:string,en:string)=>zh?cn:en
export function bad(message:string):never{throw Error(message)}
export function why(e:unknown){return e instanceof Error?e.message:'请核对波的条件 / check the wave parameters'}
export const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)
export function numberIn(x:unknown,key:string,a:number,b:number){
  if(!finite(x)||x<a||x>b)bad(`${key} 取值范围 / range ${a} … ${b}`)
  return x
}
export function match(a:number,b:number,tolerance=32*Number.EPSILON){
  return a===b||Math.abs(a-b)<=Math.max(Math.abs(a),Math.abs(b))*tolerance
}
export const clamp=(x:number,a:number,b:number)=>Math.min(b,Math.max(a,x))
export const num=(x:number,d?:number)=>String(d?+x.toPrecision(d):readable(x)).replace(/^-/, '−')
export const wrap=(turn:number)=>turn-Math.floor(turn)
export const signed=(turn:number)=>turn-Math.floor(turn+.5)
export function scaled(x:number,unit:string,d=5){
  const n=Math.abs(x),p=n===0||n>=.1&&n<1e3?0:Math.floor(Math.log10(n)/3)
  const u:Record<number,string>={[-5]:'f',[-4]:'p',[-3]:'n',[-2]:'μ',[-1]:'m',0:'',1:'k',2:'M',3:'G'}
  const prefix=u[p]
  return `${num(prefix===undefined?x:x/10**(p*3),d)} ${prefix??''}${unit}`
}
export function length(x:number,d=5){
  if(Math.abs(x)>=.01&&Math.abs(x)<.1)return num(x*100,d)+' cm'
  return scaled(x,'m',d)
}
export const seconds=(x:number,d=5)=>scaled(x,'s',d)
export const freq=(x:number,d=5)=>scaled(x,'Hz',d)
export const factor=(unit:string)=>units.get(unit)??bad('纵轴单位用 m、cm、mm、μm、nm 或 relative / invalid vertical scale')
export const axisUnit=(unit:string,zh:boolean)=>unit==='relative'?zh?'相对值':'relative':unit
export const yValue=(y:number,unit:string,zh:boolean,d=5)=>num(y/factor(unit),d)+' '+axisUnit(unit,zh)
export function zeroRoundoff(x:number,scale:number){return Math.abs(x)<=16*Number.EPSILON*scale?0:x}
/** Keep exact quadrant values. Else retain the phase of even a minute displacement. */
export function unitVector(turn:number){
  const a=signed(turn),q=Math.round(a*4)
  if(Math.abs(a-q/4)<2*Number.EPSILON)return {u:q===0?1:Math.abs(q)===2?-1:0,v:Math.abs(q)===1?q:0}
  return {u:Math.cos(tau*a),v:Math.sin(tau*a)}
}
