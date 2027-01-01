import {digits} from '../../../model/lecture/physics/controls.js'
import {Arrow,blue,Guide,muted,paper,seq,teal,warm} from './paper.js'

export const navy='var(--lab-print)',sky='var(--lab-sky)',ochre='var(--lab-ochre)'
export const num=(v:number,n=5)=>digits(v,n).replaceAll('-','−')
export const signed=(v:number,n=5)=>(v>0?'+':'')+num(v,n)
export const wash=(c:string,amount:number)=>`color-mix(in srgb, ${c} ${amount}%, ${paper})`
export const paint=(id:string,kind:string)=>`url(#${id}-${kind})`
export const halo={paintOrder:'stroke',stroke:paper,strokeWidth:4,strokeLinejoin:'round'} as const

// Light and dark editions use the same hatch pitch and the board's ink colours.
export function Engraving({uid}:{uid:string}){
  return <defs>
    {[[navy,'steel'],[teal,'alloy'],[warm,'copper'],[blue,'blue']].map(([tone,name])=>
      <linearGradient key={name} id={uid+'-'+name} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor={wash(tone!,36)}/>
        <stop offset=".22" stopColor={wash(tone!,9)}/>
        <stop offset=".74" stopColor={wash(tone!,17)}/>
        <stop offset="1" stopColor={wash(tone!,49)}/>
      </linearGradient>)}
    <pattern id={uid+'-hatch'} patternUnits="userSpaceOnUse" width={6} height={6} patternTransform="rotate(35)">
      <path d="M0 0V6" stroke={navy} strokeOpacity=".48" strokeWidth="1.8"/>
    </pattern>
    <pattern id={uid+'-dots'} patternUnits="userSpaceOnUse" width={5} height={5}>
      <circle cx={1} cy={1} r={.9} fill={navy} opacity={.34}/>
      <circle cx={3.5} cy={3.5} r={.9} fill={navy} opacity={.34}/>
    </pattern>
  </defs>
}

export function Journal({x,y,r=8,c=navy}:{x:number;y:number;r?:number;c?:string}){
  return <g transform={`translate(${x} ${y})`}>
    <circle r={r} fill={paper} stroke={c} strokeWidth={2.2}/>
    <circle r={r*.65} fill={wash(c,25)} stroke={c} strokeWidth={1.15}/>
    <circle r={r*.28} fill={c}/>
  </g>
}
export function Grip({x,y,vertical=false,c=blue,space=11}:{x:number;y:number;vertical?:boolean;c?:string;space?:number}){
  return <g transform={`translate(${x} ${y}) rotate(${vertical?90:0})`} fill="none" stroke={c} strokeWidth={2.1}
    strokeLinecap="round" strokeLinejoin="round" pointerEvents="none">
    <path d={`M${-space} -4l-4 4 4 4M${space} -4l4 4 -4 4`}/>
  </g>
}
export function Dimension({x1,x2,y,c=muted}:{x1:number;x2:number;y:number;c?:string}){
  const w=Math.abs(x2-x1),dx=Math.sign(x2-x1)*Math.min(w/2,6)
  return <g>
    <path d={`M${x1} ${y-5}v10m0-5H${x2}m0-5v10`} stroke={c} strokeWidth={1.4} fill="none"/>
    {w>4&&<path d={`M${x1} ${y}l${dx} -2v4ZM${x2} ${y}l${-dx} -2v4Z`} fill={c}/>}
  </g>
}
export function ArcArrow({x,y,r,start,angle,c=navy,width=2.5}:{
  x:number;y:number;r:number;start:number;angle:number;c?:string;width?:number
}){
  const phi=(d:number)=>d*Math.PI/180,px=(d:number)=>x+r*Math.cos(phi(d)),py=(d:number)=>y-r*Math.sin(phi(d))
  const end=start+angle,cut=end-Math.sign(angle)*Math.min(510/r,Math.abs(angle)*.75)
  if(!angle)return null
  return <g>
    <path d={`M${px(start)} ${py(start)}A${r} ${r} 0 ${Math.abs(cut-start)>180?1:0} ${angle>0?0:1} ${px(cut)} ${py(cut)}`}
      fill="none" stroke={c} strokeWidth={width}/>
    <Arrow x1={px(cut)} y1={py(cut)} x2={px(end)} y2={py(end)} color={c} width={width}/>
  </g>
}

export function Bearings({x,y,w,uid}:{x:number;y:number;w:number;uid:string}){
  return <g transform={`translate(${x} ${y})`}>
    {[-1,1].map(side=><g key={side} transform={`scale(1 ${side})`}>
      <path d={`M0 27h${w}v9H0Z`} fill={paint(uid,'hatch')}/>
      <rect x={-2} y={21} width={w+4} height={6} stroke={navy} strokeWidth={1.6} fill={sky} rx={1.5}/>
      {seq(2).map(i=><circle key={i} cx={i?w-5:5} cy={24} r={1.5} fill={navy}/>)}
    </g>)}
    <Guide x={-12} y={0} u={w+14} v={0} color={muted} width={1}/>
  </g>
}
