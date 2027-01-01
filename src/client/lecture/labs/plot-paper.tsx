import {useId,useContext,type ComponentProps,type ReactNode} from 'react'
import {Hand} from '../physics/drag.js'
import {Guide,Tag,muted,faint,blue,Pin,Drag,paper} from './paper.js'
import {digits} from '../../../model/lecture/physics/controls.js'
import {Label} from './step-paper.js'

/** 图上给人看的数：1 以上最多三位小数，1 以下最多四位有效数字。收完只剩一两位、看着像个整齐数的（0.200001、1.99999），原样留着。 */
export function clean(v:number,n=3){
  const size=Math.abs(v),keep=size<1?4:size<1e5?Math.floor(Math.log10(size))+4:n
  if(!Number.isFinite(v)||!v||n<=keep)return digits(v,n)
  const full=digits(v,n),short=digits(v,keep)
  const left=short.replace(/e.*$/,'').replace(/\D/g,'').replace(/^0+/,'').length
  return Number(short)!==Number(full)&&(left<=2||Number.isInteger(Number(short)))?full:short
}
export const space=(compact=false)=>({w:compact?400:640,h:compact?400:320})
export function plane(w:number,h:number,x0:number,x1:number,y0:number,y1:number,
  {top=48,bottom=52,left=50,right=32,equal=false}:{top?:number;bottom?:number;left?:number;right?:number;equal?:boolean}={}){
  const dx=w-left-right,dy=h-top-bottom,m=dx/(x1-x0),n=dy/(y1-y0)
  const sx=equal?Math.min(m,n):m,sy=equal?sx:n
  const l=left+(dx-(x1-x0)*sx)/2,b=h-bottom-(dy-(y1-y0)*sy)/2
  const X=(x:number)=>l+(x-x0)*sx,Y=(y:number)=>b-(y-y0)*sy
  const u=(x:number)=>(x-l)/sx+x0,v=(y:number)=>(b-y)/sy+y0
  return {w,h,x0,x1,y0,y1,l,r:X(x1),b,t:Y(y1),sx,sy,X,Y,u,v}
}
export type Plane=ReturnType<typeof plane>
export function Clipped({g,children}:{g:Plane;children:ReactNode}){
  const id=useId().replace(/[^a-z0-9_-]/gi,'')+'-plot'
  return <g><defs><clipPath id={id}><rect x={g.l} y={g.t} width={g.r-g.l} height={g.b-g.t}/></clipPath></defs>
    <g clipPath={`url(#${id})`}>{children}</g></g>
}
/** 刻度可能只隔几个像素，例如横跨大离群点和密集点群。保留网格，刻度字优先标 0 和两端。 */
function ticks(values:number[],at:(v:number)=>number,horizontal:boolean){
  const keep=new Set<number>(),taken:{x:number;r:number}[]=[]
  for(const i of [values.indexOf(0),0,values.length-1,...values.keys()]){
    if(i<0||i>=values.length||keep.has(i))continue
    const v=values[i]!,x=at(v),r=horizontal?5*clean(v).length+4:10
    if(taken.some(a=>Math.abs(x-a.x)<r+a.r))continue
    taken.push({x,r})
    keep.add(i)
  }
  return keep
}
export function Axes({g,xs=[],ys=[],x='x',y='y',grid=true,labels=true}:
  {g:Plane;xs?:number[];ys?:number[];x?:string;y?:string;grid?:boolean;labels?:boolean}){
  const {X,Y,l,r,t,b}=g
  const showX=ticks(xs,X,true),showY=ticks(ys,Y,false)
  const yb=Y(Math.max(g.y0,Math.min(g.y1,0))),xl=X(Math.max(g.x0,Math.min(g.x1,0)))
  return <g>
    {xs.map((v,i)=><g key={i}>
      {grid&&<Guide x={X(v)} y={t} u={X(v)} v={b} color={faint}/>}
      {labels&&showX.has(i)&&<Label x={X(v)} y={b+20} width={Math.min(75,2*(g.w-X(v))-9,2*X(v)-9)} text={clean(v)} tone={muted} size={15}/>}
    </g>)}
    {ys.map((v,i)=><g key={i}>
      {grid&&<Guide x={l} y={Y(v)} u={r} v={Y(v)} color={faint}/>}
      {labels&&showY.has(i)&&<Label x={l-4-Math.min(63,l-9)/2} y={Y(v)+5} width={Math.min(63,l-9)} text={clean(v)} tone={muted} size={15}/>}
    </g>)}
    <Guide x={l} y={yb} u={r} v={yb} color={muted} width={1.25} dash={false}/>
    <Guide x={xl} y={t} u={xl} v={b} color={muted} width={1.25} dash={false}/>
    {x&&<Tag x={r+7} y={yb+5} anchor="start" color={muted} size={16}>{x}</Tag>}
    {y&&<Tag x={xl} y={t-9} color={muted} size={16}>{y}</Tag>}
  </g>
}
type Neighbor={x:number;y:number;w:number;h:number;name:string;tone:string}
/** 两个不同条件落在同一点时，把一个把手引到空处。原点不动，按下时由 SVG 的逆变换消去引线偏移。 */
export function Grip({avoid,...props}:ComponentProps<typeof Drag>&{avoid?:Neighbor}){
  const hand=useContext(Hand),{cx,cy}=props
  const split=avoid&&hand&&Math.hypot(cx-avoid.x,cy-avoid.y)<40?avoid:null
  const dx=split?(cx<65?44:cx>split.w-65?-44:cx>=split.x?42:-42):0
  const dy=split?(cy<split.h*.47?29:-29):0
  return <g>
    {split&&<g>
      <Guide x={cx} y={cy} u={cx+dx} v={cy+dy} color={split.tone} width={1.4}/>
      <circle cx={cx+dx} cy={cy+dy} r={13} fill={paper} stroke={split.tone} strokeWidth={2.4}/>
      <Tag x={cx+dx} y={cy+dy+5} color={split.tone} strong size={15}>{split.name}</Tag>
    </g>}
    <g transform={`translate(${dx} ${dy})`}><Drag {...props}/></g>
  </g>
}
export function FreePoint({g,x,y,xkey='x',ykey='y',label,tone=blue,at='keep',outline=true,r=7,avoid}:{
  g:Plane;x:number;y:number;xkey?:string;ykey?:string;label:string;tone?:string;at?:'keep'|'end'|'start';outline?:boolean;r?:number;avoid?:[number,number,string]
}){
  const cx=g.X(x),cy=g.Y(y)
  return <g>
    <Pin x={cx} y={cy} id={xkey+'-'+ykey} word={label} color={tone} outline={outline} r={r}/>
    <Grip cx={cx} cy={cy} {...(avoid?{avoid:{x:g.X(avoid[0]),y:g.Y(avoid[1]),name:avoid[2],tone,w:g.w,h:g.h}}:{})}
      control={xkey} label={label} value={g.u} vertical={{control:ykey,value:(_,v)=>g.v(v)}} fixed at={at}/>
  </g>
}
