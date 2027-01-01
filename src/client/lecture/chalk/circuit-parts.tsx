import { symbol, tailless } from '../../../model/lecture/chalk/readable.js'
import type { KeyboardEvent, ReactNode } from 'react'
import type { Edge } from '../../../model/lecture/chalk/circuit-net.js'
import type { Result } from '../../../model/lecture/chalk/circuit-solve.js'
import { metric, nominal, ohmic, supply } from '../../../model/lecture/chalk/circuit-net.js'
import { about } from '../../../model/lecture/chalk/circuit-report.js'

export const ink='var(--chalk-ink)',sub='var(--chalk-sub)',blue='var(--chalk-blue)'
export const hot='var(--chalk-hot)',sea='var(--chalk-green)',paper='var(--chalk-paper)',line='var(--chalk-line)'
export interface DiagramProps {
  s:Result; active:Edge; compact?:boolean|undefined; zh:boolean; hidden:boolean; narrow:boolean
  select?:((id:string)=>void)|undefined
  branches?:string[]|undefined
}
export function Paper({width,height,title,children}:{width:number;height:number;title:string;children:ReactNode}){
  return <div style={{overflowX:'auto',maxWidth:'100%',overscrollBehaviorInline:'contain'}}>
    <svg viewBox={`0 0 ${width} ${height}`} role="group" aria-label={title} width={width} height={height}
      className="dt2-chalk-circuit" style={{display:'block',margin:'auto',width:'100%',height:'auto',minWidth:width*.91,maxWidth:width*1.19,fontFamily:'inherit'}}>
      <g stroke={ink} strokeWidth={1.65} fill="none" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </g>
    </svg>
  </div>
}
export function Label({x,y,color=ink,align='middle',size=14,bold,text,mask=false,id}:{
  /** 元件代号，数字排成下标，写在 text 前面。 */
  id?:string;x:number;y:number;color?:string;align?:'start'|'middle'|'end';size?:number;bold?:boolean;text:string;mask?:boolean
}){
  return <text x={x} y={y+size*.34} textAnchor={align} stroke={mask?paper:'none'} strokeWidth={mask?5:0} paintOrder="stroke"
    fill={color} fontWeight={bold?650:480} fontSize={size} style={{fontVariantNumeric:'tabular-nums'}}>{id!==undefined&&<>{symbol(id)[0]}{symbol(id)[1]&&<tspan fontSize={size*.72} dy={size*.22}>{symbol(id)[1]}</tspan>}</>}{id!==undefined&&symbol(id)[1]&&text?<tspan dy={-size*.22}>{text}</tspan>:text}</text>
}
export function Joint({x,y,name,above=false}:{x:number;y:number;name?:string|undefined;above?:boolean}){
  return <g><circle cx={x} cy={y} r={3} fill={ink} stroke="none"/>
    {name&&<Label text={name} x={x} y={y+(above?-16:16)} size={13.5} bold mask/>}</g>
}
export function Ground({x,y}:{x:number;y:number}){
  return <path d={`M${x} ${y}v7m-9 0h18m-15 4h12m-9 4h6`}/>
}

function Glyph({p,color,angle}:{p:Edge;color:string;angle:number}){
  const disc=<circle r={14.5} fill={paper}/>
  const axis=<path d="M-20 0H-15M15 0H20"/>
  const poles=<g strokeWidth="1.35"><path d="M-11 0h6m-3 -3v6"/><path d="M5 0h6" transform={`rotate(${-angle} 8 0)`}/></g>
  if(ohmic(p)&&p.kind==='resistor')return <>
    <rect x={-19} y={-7.5} width={38} height={15} rx={1.5} fill={paper} strokeWidth={1.9}/>
    <path d="M-17 3H17V6H-17Z" fill={color} opacity={.18} stroke="none"/>
    <path d="M-14 4H14" opacity={.52} strokeWidth="1.45" strokeDasharray=".2 3"/>
  </>
  if(p.kind==='switch')return <>
    <circle cx={-17} r={2.2} fill={paper}/><circle cx={17} r={2.2} fill={paper}/>
    <path d={p.closed?'M-14.8 0H15':'M-15 -1L10 -14'} strokeWidth={2.15}/>
  </>
  if(p.kind==='wire')return <path d="M-20 0H20"/>
  if(p.kind==='capacitor')return <>
    <path d="M-20 0H-4M4 0H20"/><path d="M-4 -14V14M4 -14V14" strokeWidth={2.7}/>
    <path d="M-16 -9h6m-3 -3v6" strokeWidth="1.3"/><path d="M10 -9h6" transform={`rotate(${-angle} 13 -9)`} strokeWidth="1.3"/>
  </>
  if(p.kind==='diode')return <>
    <path d="M-20 0H-11M10 0H20M10 -12V12"/>
    <path d="M-11 -11L10 0L-11 11Z" fill={paper} strokeWidth={2}/>
    <path d="M-8 2H3L-8 8Z" stroke="none" fill={color} opacity={.45}/>
  </>
  if(p.kind==='lamp')return <>{axis}{disc}<path d="M-10 -10L10 10M10 -10L-10 10"/></>
  if(p.kind==='current')return <>{axis}{disc}<path d="M-8 0H8M2 -5L8 0 2 5"/></>
  if(supply(p))return <>{axis}{disc}{poles}</>
  return <>{axis}{disc}
    <g transform={`rotate(${-angle})`}><Label x={0} y={0} bold text={p.kind==='ammeter'?'A':'V'} color={color}/></g>
    <path d="M-21 -9h6m-3 -3v6" strokeWidth="1.3"/><path d="M15 -9h6" transform={`rotate(${-angle} 18 -9)`} strokeWidth="1.3"/>
  </>
}
export function press(props:DiagramProps,p:Edge){
  const {s,zh,hidden,select}=props
  const label=hidden?[p.id,p.a,p.b,nominal(p,zh)].join(' '):about(s,p,zh)
  return {
    'data-chalk-id':p.id,'aria-label':label,
    role:select?'button':'img',tabIndex:select?0:undefined,
    onClick:select?()=>select(p.id):undefined,
    onKeyDown:(e:KeyboardEvent<SVGGElement>)=>{
      if(select&&(e.key==='Enter'||e.key===' ')){e.preventDefault();e.stopPropagation();select(p.id)}
    },
    style:{cursor:select?'pointer':'default'},
  }
}

/** 图上写的元件名。 */
export const shown=(s:Result,p:Edge)=>tailless(p.id,s.net.edges.filter(e=>e.kind!=='wire').map(e=>e.id))
export function Component({d,p,x,y,flip=false,vertical=false,place='normal',arrow=true}:{
  d:DiagramProps;p:Edge;x:number;y:number;flip?:boolean;vertical?:boolean
  place?:'left'|'right'|'above'|'below'|'normal'|'inline';arrow?:boolean
}){
  const {s,hidden,active,zh}=d,lit=p===active
  const col=lit?blue:ink,angle=(vertical?90:0)+(flip?180:0)
  const current=s.branch.get(p.id)!.i
  const val=nominal(p,zh)
  const branch=!hidden&&d.branches?.includes(p.id)?metric(Math.abs(current),'A'):undefined
  const title=place==='inline'?' · '+val:branch&&p.id.length+branch.length<=10?' · '+branch:''
  const side=vertical||place==='right'||place==='left'
  const textX=side?(place==='left'?-24:24):0
  const align=side?(place==='left'?'end':'start'):'middle'
  const h=place==='inline'?(p.kind==='switch'?-24:-21):side?(val?-9:0):place==='below'?24:p.kind==='switch'?-27:place==='above'?-40:-24
  const otherY=side?10:place==='below'?43:place==='above'?-22:24
  return <g {...press(d,p)} transform={`translate(${x} ${y})`} stroke={col}>
    <rect x={-34} y={-22} width={68} height={44} rx={9} fill="transparent" stroke="none"/>
    <g transform={`rotate(${angle})`}>
      {lit&&<rect x={-24} y={-17.5} width={48} height={35} rx={10} fill={blue} opacity={.09} stroke="none"/>}
      <path d="M-22 0H-19M19 0H22" strokeWidth={2}/>
      <Glyph p={p} color={col} angle={angle}/>
      {arrow&&!hidden&&current!==0&&p.kind!=='current'&&p.kind!=='wire'&&
        <path d="M25 -4L33 0 25 4Z" transform={current>0?'':'rotate(180)'} fill={lit?blue:sea} stroke="none" data-current={p.id}/>}
    </g>
    <Label id={shown(s,p)} text={title} x={textX} y={h} align={align} color={branch?sea:col} bold/>
    {val&&place!=='inline'&&<Label text={val} x={textX} y={otherY} size={13.5} align={align} color={lit?blue:sub}/>}
  </g>
}
