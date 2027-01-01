/** 同一套印色。字母、轮廓和方向也分别标出物质，不需要靠颜色猜。 */
import type { ReactNode } from 'react'
import { Drag, Guide, Pin, Tag, blue, faint, muted, paper, seq, spot } from './paper.js'
export const navy = '#112e77', gold = '#ffc042', slate = '#bbd5e7', violet = '#b690fa', coral = '#ff817e', azure = '#6ac4ff'
export const keyline = 'var(--lab-print)'
export const wash = 'var(--lab-wash)'
export const shaft = 'var(--lab-ochre)'
export const shade = (id:string) => 'url(#'+id+'-stipple)'
export const mix = (a:number,b:number,q:number) => a+(b-a)*q
export const smooth = (x:number) => x < 0 ? 0 : x > 1 ? 1 : x*x*(3-2*x)
export const angleAt = (a:number,r:number):[number,number] => [Math.sin(a)*r,-Math.cos(a)*r]
export function Print({id}:{id:string}){
  return <defs>
    <pattern id={id+'-stipple'} width={4.4} height={4.4} patternUnits="userSpaceOnUse" patternTransform="rotate(22)">
      <circle cx={1.6} cy={1.6} r={1.05} fill={navy} opacity=".53"/>
    </pattern>
    <pattern id={id+'-hatch'} width={5} height={5} patternUnits="userSpaceOnUse" patternTransform="rotate(33)">
      <path d="M0 0V5" stroke={keyline} strokeWidth={2} opacity=".42"/>
    </pattern>
  </defs>
}

/** 有色底上的字不使用壳内为透明图准备的白边。 */
export function Letter({children,x=0,y=0,size=13,color=navy}:
  {children:ReactNode; x?:number; y?:number; size?:number; color?:string}){
  return <text x={x} y={y+size*.345} fill={color} textAnchor="middle" fontWeight={720} className="dt2-lab-bare" fontSize={size}>{children}</text>
}

export function Carbon({x,y,r=10,marked=false}:{x:number;y:number;r?:number;marked?:boolean}){
  return <g transform={`translate(${x} ${y}) scale(${r/11})`} data-carbon={marked?'marked':'plain'}>
    <circle r={11} fill={marked?violet:navy} stroke={keyline} strokeWidth={1.45}/>
    <circle r={10} fill={marked?'#d5baff':'#274382'} stroke={navy} strokeWidth={2}/>
    <path d="M-7 5Q4 9 9-3A9 9 0 0 1-7 5" fill={marked?'#8760d8':navy}/>
    <path d="M-6 -2Q-5 -6 -1 -6.4" stroke="#fff" fill="none" strokeWidth="2.4" opacity=".95"/>
    {marked&&<path d="M0 -4.1 4.1 0 0 4.1 -4.1 0Z" fill={navy}/>}
  </g>
}
export function Phosphate({x,y,r=11,free=false}:{x:number;y:number;r?:number;free?:boolean}){
  return <g transform={`translate(${x} ${y}) scale(${r/12})`} data-phosphate={free?'inorganic':'bound'}>
    <circle r={12} fill={free?'#fff1bf':gold} stroke={navy} strokeWidth="2"/>
    <path d="M-9 5Q0 11 10 0A10 10 0 0 1-9 5" fill="#ee8a27"/>
    <path d="M-8 -4Q-6 -8 -2 -8" stroke="#fff" fill="none" strokeWidth={2.2}/>
    <Letter size={free?12:14}>{free?'Pᵢ':'P'}</Letter>
  </g>
}
export function Proton({x,y,r=11}:{x:number;y:number;r?:number}){
  return <g transform={`translate(${x} ${y}) scale(${r/11})`} data-ion="H+">
    <circle r={11} fill={coral} stroke={navy} strokeWidth={1.7}/>
    <path d="M-7 -4Q-6 -7 -2 -8" stroke="#fff" strokeWidth={2}/>
    <path d="M-4 0H4M0 -4V4" fill="none" stroke={navy} strokeWidth="2.3"/>
  </g>
}
export function Electron({x,y,r=8}:{x:number;y:number;r?:number}){
  return <g transform={`translate(${x} ${y}) scale(${r/8})`} data-electron="">
    <circle r={9.3} fill={paper}/><circle r={8} fill={azure} stroke={navy} strokeWidth={1.8}/>
    <path d="M-3.5 0H3.5" stroke={navy} strokeWidth={2.4}/>
  </g>
}
export function Ticket({x,y,text,fill=gold,size=15,w=49,h=24,id}:{x:number;y:number;text:string;fill?:string;size?:number;w?:number;h?:number;id?:string}){
  return <g transform={`translate(${x} ${y})`} data-ticket={text}>
    <rect x={-w/2} y={-h/2} width={w} height={h} rx={h/2} fill={fill} stroke={navy} strokeWidth="1.8"/>
    {id&&<path d={`M${-w/2+6} ${h*.32} Q${w*.25} ${h*.42} ${w/2-1} -1 Q${w/2-1} ${h*.46} ${w/2-12} ${h*.46} H${-w/2+9}Z`} fill={shade(id)}/>}
    <path d={`M${-w/2+4} -2q2 -5 6 -5`} stroke="white" strokeWidth={2} fill="none"/>
    <Letter size={size}>{text}</Letter>
  </g>
}

/** 沿图上刻度拖动，或使用宿主的键盘与触控尺。静态授课时不画多余的控制面板。 */
export function Rail({control, label, x, y, span, values, n, start=0, scale=1, r=26}:{
  control:string; label:string; x:number; y:number; span:number; values:string[]; n:number; start?:number; scale?:number; r?:number
}){
  const dx=span/(values.length-1)
  const xx=x+(n-start)*dx/scale
  const pick=values[Math.round((n-start)/scale)]
  return <g {...spot(control+'-rail',label+' '+pick)}>
    <Guide x={x} y={y} u={x+span} v={y} dash={false} color={faint} width={4}/>
    {seq(values.length).map(i=><g key={i}>
      <circle cx={x+i*dx} cy={y} r={3.5} fill={muted}/>
      <Tag x={x+i*dx} y={y-13} strong={pick===values[i]} color={pick===values[i]?blue:muted} size={16}>{values[i]}</Tag>
    </g>)}
    <Pin x={xx} y={y} r={7} outline id={control+'-pin'} word={label+' '+pick}/>
    <Drag control={control} cx={xx} cy={y} r={r} label={label+' '+pick} value={v=>start+scale*(v-x)/dx}/>
  </g>
}

export function Counter({x,y,n,kind,size=11}:{x:number;y:number;n:number;kind:'ATP'|'ADP'|'NADH';size?:number}){
  const columns = n>6 ? Math.ceil(n/2) : n
  const tone=kind==='ATP'?gold:kind==='ADP'?slate:azure
  return <g data-counter={kind} data-count={n}>
    {seq(n).map(i=>{
      const xx=x+(i%columns-(columns-1)/2)*(size+3)
      const yy=y+(n>6?(i>=columns?.62:-.62)*size:0)
      return kind==='NADH'
        ? <path key={i} d={`M${xx-size*.49} ${yy}l${size*.49} ${-size*.55} ${size*.49} ${size*.55} ${-size*.49} ${size*.55}Z`} fill={tone} stroke={navy} strokeWidth="1.35"/>
        : <rect key={i} x={xx-size*.42} y={yy-size*.52} width={size*.84} height={size*1.04} rx={size*.29} fill={tone} stroke={navy} strokeWidth="1.35"/>
    })}
    {!n&&<path d={`M${x-6} ${y}h12`} stroke={muted} strokeWidth={2}/>}
  </g>
}
