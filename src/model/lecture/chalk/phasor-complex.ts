/** Complex RMS amplitudes referred to cos(ωt). Values are in SI throughout. */
import { readable } from './readable.js'
export type C=readonly [real:number,imag:number]
export const zero:C=[0,0]
export const one:C=[1,0]
export const tau=2*Math.PI
export const root2=Math.SQRT2
export const plus=(v:C,w:C):C=>[v[0]+w[0],v[1]+w[1]]
export const minus=(v:C,w:C):C=>[v[0]-w[0],v[1]-w[1]]
export const times=(v:C,w:C):C=>[v[0]*w[0]-v[1]*w[1],v[0]*w[1]+v[1]*w[0]]
export const scaled=(v:C,k:number):C=>[v[0]*k,v[1]*k]
export const neg=(v:C):C=>[-v[0],-v[1]]
export const conjugate=(v:C):C=>[v[0],-v[1]]
export const mag=(v:C)=>Math.hypot(v[0],v[1])
export const round=(v:number,digits?:number)=>String(digits?+v.toPrecision(digits):readable(v)).replace('-','−')
export const pair=(zh:boolean)=>(a:string,b:string)=>zh?a:b
export function invalid(s:string):never{throw Error(s)}
export const finite=(x:unknown):x is number=>typeof x==='number'&&Number.isFinite(x)
export function same(a:number,b:number,tol=1e-10){
  return a===b||Math.abs(a-b)<=Math.max(Math.abs(a),Math.abs(b))*tol
}
export function divide(a:C,b:C):C{
  const k=mag(b)
  if(!k)invalid('除数为零 / cannot divide by zero')
  return scaled(times(a,conjugate(scaled(b,1/k))),1/k)
}
export function polar(amplitude:number,deg:number):C{
  const v=deg/90
  if(Number.isInteger(v)){
    const u=[one,[0,1],[-1,0],[0,-1]] as const
    return scaled(u[(v%4+4)%4]!,amplitude)
  }
  const a=deg%360*Math.PI/180
  return [amplitude*Math.cos(a),amplitude*Math.sin(a)]
}
/** Discard only roundoff relative to a subtraction's own scale. */
export function tidy(v:C,scale=mag(v)):C{
  const tol=scale*Number.EPSILON*12
  return [Math.abs(v[0])<=tol?0:v[0],Math.abs(v[1])<=tol?0:v[1]]
}
export function arg(v:C):number|undefined{
  if(!mag(v))return
  const [x,y]=tidy(v)
  return Math.atan2(y,x)*180/Math.PI
}
export function instantaneous(v:C,degrees:number){
  return tidy(times(v,polar(root2,degrees)))[0]
}
export function metric(n:number,unit:string,digits?:number){
  const x=Math.abs(n)
  const e=x===0||x>=.1&&x<1000?0:Math.floor(Math.log10(x)/3)
  const names:Record<number,string>={[-5]:'f',[-4]:'p',[-3]:'n',[-2]:'μ',[-1]:'m',0:'',1:'k',2:'M',3:'G',4:'T'}
  const prefix=names[e]
  return round(n/(prefix===undefined?1:10**(3*e)),digits)+' '+(prefix??'')+unit
}
export const phaseName=(angle:number)=>round(angle)+'°'
export function phasor(v:C,unit:string,digits?:number){
  const a=arg(v)
  return metric(mag(v),unit,digits)+(a===undefined?'':' ∠ '+phaseName(a))
}
export function rectangular(v:C,unit:string){
  const [x,y]=tidy(v)
  if(!y)return round(x,6)+' '+unit
  return (x?round(x,6)+(y>0?' + ':' − '):y<0?'−':'')+'j'+round(Math.abs(y),6)+' '+unit
}
