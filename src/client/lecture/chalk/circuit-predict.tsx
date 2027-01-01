/** Only given values determine this scale. Do not inspect the solved voltage
 * to choose an endpoint, label or mark position before the student's guess. */
import { useRef } from 'react'
import type { PointerEvent } from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { metric } from '../../../model/lecture/chalk/circuit-net.js'
import { read } from '../../../model/lecture/chalk/circuit-solve.js'
import { Label, blue, hot, line, paper, sub } from './circuit-parts.js'
import type { DiagramProps } from './circuit-parts.js'

export function Prediction({d,props}:{d:DiagramProps;props:ChalkViewProps}){
  const ref=useRef<SVGSVGElement>(null)
  const {hidden,predict,guess}=props
  const {s,zh}=d
  const {amp,cap,edges,quantity,target}=s.net
  if(quantity!=='voltage'||(!hidden&&guess===undefined)||(!amp&&!cap)||target!==(amp??cap))return null
  const volts=edges.filter(p=>p.kind==='source')
  if(cap&&(volts.length>1||edges.some(p=>p.kind==='current')))return null
  const scale=Math.max(Math.abs(volts[0]?.value??0),Math.abs(cap?.initial??0))
  const lo=amp?amp.low:-scale,hi=amp?amp.high:scale
  if(!Number.isFinite(lo)||!Number.isFinite(hi)||hi<=lo)return null
  const inRange=(n:number|undefined):n is number=>n!==undefined&&n>=lo&&n<=hi
  const label=zh?'标出预测电压':'Mark the predicted voltage'
  const x=(v:number)=>25+(v-lo)/(hi-lo)*258
  const update=(v:number)=>predict?.(Math.max(lo,Math.min(hi,Number(v.toPrecision(4)))))
  const drag=(e:PointerEvent<SVGRectElement>)=>{
    const m=ref.current?.getScreenCTM()
    if(!m||!e.currentTarget.hasPointerCapture(e.pointerId))return
    const u=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()).x
    update(lo+(u-25)/258*(hi-lo))
  }
  const actual=hidden?undefined:read(s)
  if(!hidden&&(!inRange(guess)||!inRange(actual)))return null
  return <svg ref={ref} width="308" height="79" viewBox="0 0 308 79" role="group" aria-label={label}
    style={{display:'block',margin:'auto',width:'100%',height:'auto',maxWidth:370}}>
    <Label x={154} y={12} text={hidden?label:zh?'菱形是预测，圆点是结果':'Diamond · guess, dot · result'} size={13.5} color={sub}/>
    <path d="M25 41H283" stroke={sub} strokeWidth={1.6}/>
    {Array.from({length:11},(_,i)=><path key={i} d={`M${25+25.8*i} 36v10`} stroke={i%5?line:sub} strokeWidth={1.5}/>)}
    <Label x={16} y={60} align="start" text={metric(lo,'V',4)} color={sub} size={13.5}/>
    <Label x={292} y={60} align="end" text={metric(hi,'V',4)} color={sub} size={13.5}/>
    {lo===-hi&&<Label x={154} y={60} text="0" size={13.5} color={sub}/>}
    {inRange(guess)&&<path d={`M${x(guess)} 31l9 10-9 10-9-10Z`} stroke={hot} strokeWidth={2} fill={paper}/>}
    {inRange(actual)&&<circle cx={x(actual)} cy="41" r="5" fill={blue}/>}
    {hidden&&predict&&<rect x={9} y={20} width={290} height={52} fill="transparent" style={{touchAction:'none',cursor:'pointer'}}
      role="slider" aria-label={label} aria-valuemin={lo} aria-valuemax={hi} aria-valuenow={inRange(guess)?guess:(lo+hi)/2}
      aria-valuetext={guess!==undefined?metric(guess,'V'):zh?'尚未标出':'Not yet marked'} tabIndex={0}
      onPointerDown={e=>{if(e.button!==0)return;e.currentTarget.setPointerCapture(e.pointerId);drag(e)}}
      onPointerMove={drag}
      onKeyDown={e=>{
        const v=guess??(lo+hi)/2,k=(hi-lo)/100
        const to:Record<string,number>={ArrowLeft:v-k,ArrowRight:v+k,ArrowUp:v+k,ArrowDown:v-k,End:hi,Home:lo}
        if(Object.hasOwn(to,e.key)){e.stopPropagation();e.preventDefault();update(to[e.key]!)}
      }}/>}
  </svg>
}
