import {digits} from '../../../model/lecture/physics/controls.js'
import {PlaceOnAxis,blue,faint,ink,muted,paper,seq,spot,useMark,warm} from './paper.js'
import {Txt,print} from './p18-ink.js'

export const plum='var(--dt2-plum)'
export const coral='var(--dt2-coral-ink)'
export const mixInk=(tone:string,amount:number)=>`color-mix(in srgb, ${tone} ${amount}%, var(--lab-paper))`
export const val=(n:number,sig=4)=>digits(n,sig).replace(/^-/, '−')
export const measure=(n:number,sig=4)=>(Number(n.toPrecision(sig))===Number(n.toPrecision(14))?'':'≈ ')+val(n,sig)
export type XY=[number,number]
export const points=(a:XY[])=>a.map(pair=>pair.join(',')).join(' ')

export function Screen({id,c=blue}:{id:string;c?:string}){
  return <defs>
    <pattern id={id} width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(24)">
      <rect width={6} height={6} fill={mixInk(c,11)}/>
      <circle cx={3} cy={3} r={1.1} fill={c} opacity={.56}/>
    </pattern>
  </defs>
}

export function Knob({x,y,c=blue,diamond=false}:{x:number;y:number;c?:string;diamond?:boolean}){
  return <g transform={`translate(${x} ${y})`}>
    {diamond?<path d="M0 -10L10 0L0 10L-10 0Z" fill={paper} stroke={c} strokeWidth={2.6}/>:
      <circle r={8.2} stroke={c} strokeWidth={2.6} fill={paper}/>}
    <circle r={3.7} fill={c}/>
  </g>
}

// 预测时只画题目给的量和一把空尺。结束才让两种标记落在同一坐标上。
export function Prediction({w,h,answer}:{w:number;h:number;answer:number}){
  const mark=useMark()
  if(!mark)return null
  const {min,max,step,unit}=mark.axis
  const k=(w-84)/(max-min),X=(n:number)=>42+(n-min)*k,y=h-40
  const count=step===1&&Number.isInteger(max-min)&&max-min<=6?max-min:4
  return <g>
    <path d={`M16 ${h-92}H${w-16}`} stroke={faint}/>
    <Txt x={w/2} y={h-67} w={w-32} size={18} c={print} text={mark.label+(unit?' / '+unit:'')} bold/>
    <path d={`M42 ${y}H${w-42}`} stroke={ink} strokeWidth={1.8}/>
    {seq(count*4+1).map(i=>{
      const n=min+(max-min)*i/(count*4),x=X(n)
      return <g key={i}>
        {(i%4===0||step!==1)&&<path d={`M${x} ${y}v${i%4?4:9}`} stroke={muted} strokeWidth={1.6}/>}
        {i%4===0&&<Txt x={x} y={y+30} w={(w-84)/count-3} text={val(n,5)} size={16}/>}
      </g>
    })}
    {mark.value!==undefined&&<g data-mark="" transform={`translate(${X(mark.value)} ${y})`}
      {...spot('lab-mark',mark.describe(mark.value))}>
      <path d="M-7 -19H7L0 -9Z" fill={warm}/>
      <path d="M0 -10V12" stroke={warm} strokeDasharray="3 3" strokeWidth={3}/>
    </g>}
    {mark.phase==='done'&&<circle data-answer="" cx={X(answer)} cy={y} r={6.8}
      fill={blue} stroke={paper} strokeWidth={2} {...spot('lab-reality',mark.label+' '+val(answer,6)+mark.axis.unit)}/>}
    <PlaceOnAxis x={14} y={y-23} width={w-28} height={59} zero={X(0)} unit={k}/>
  </g>
}

type Item={label:string;text:string;color:string;id:string}
export function SumLine({w,h,items,sign='+'}:{w:number;h:number;items:[Item,Item,Item];sign?:string}){
  const span=w/3,equal=items.some(i=>i.text.startsWith('≈'))?'≈':'='
  return <g>
    <path d={`M14 ${h-90}H${w-14}`} stroke={faint} strokeWidth={1.5}/>
    {items.map(({label,text,color,id},i)=><g key={id}>
      <Txt x={span*(i+.5)} y={h-60} w={span-16} size={17} c={color} text={label} bold/>
      <Txt x={span*(i+.5)} y={h-23} w={span-25} size={24} c={color} text={text.replace(/^≈ /,'')} bold id={id} word={label+' '+text}/>
    </g>)}
    {[sign,equal].map((s,i)=><Txt key={i} x={span*(i+1)} y={h-25} w={24} text={s} size={22} c={muted}/>)}
  </g>
}
