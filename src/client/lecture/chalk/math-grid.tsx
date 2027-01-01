import { useId, useRef } from 'react'
import type { CSSProperties, KeyboardEvent, PointerEvent, ReactNode } from 'react'
import { numberStr as num } from '../../../model/lecture/chalk/math-expression.js'
import type { XY } from '../../../model/lecture/chalk/math-geometry.js'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { tex } from '../../ui/tex.js'

export const blue='var(--chalk-blue)',hot='var(--chalk-hot)',green='var(--chalk-green)',ink='var(--chalk-ink)'
export const sub='var(--chalk-sub)',paper='var(--chalk-paper)',line='var(--chalk-line)'
export const mix=(c:string,p:number)=>'color-mix(in srgb, '+c+' '+p+'%, transparent)'
export const color=(i:number)=>[blue,hot,green,ink,sub,blue][i%6]!
export const dash=(i:number)=>[undefined,'8 4','3 5','14 4 2 4','6 3 2 3','1 4'][i%6]
export const muted=(p:ChalkViewProps,id:string)=>!!p.scene.focus?.length&&!p.scene.focus.includes(id)
export const clamp=(v:number,a:number,b:number)=>Math.max(a,Math.min(b,v))
export const acc=(id:string,label:string,p:ChalkViewProps)=>({
  'data-chalk-id':id,'aria-label':label,onClick:()=>p.pick?.(id),
})
export const font:CSSProperties={fontSize:13,fontFamily:'inherit',fontVariantNumeric:'tabular-nums'}
export function MathInk({body}:{body:string}){
  return <span style={{fontSize:'1.02em'}} dangerouslySetInnerHTML={{__html:tex(body)}}/>
}
export function InkLine({id,p,children,c,style,sample}:{id:string;p:ChalkViewProps;children:ReactNode;c?:string|undefined;style?:CSSProperties;sample?:number}){
  return <div data-chalk-id={id} onClick={()=>p.pick?.(id)} style={{display:'flex',alignItems:'center',gap:8,minWidth:0,color:c??ink,...style}}>
    {sample!==undefined?<svg width="21" height="8" aria-hidden style={{flexShrink:0}}>
      <path d="M1 4h19" stroke={color(sample)} strokeWidth={2.6} strokeLinecap="round" strokeDasharray={dash(sample)}/>
    </svg>:null}
    <span style={{maxWidth:'100%',overflowX:'auto',overflowWrap:'anywhere',paddingBlock:4}}>{children}</span>
  </div>
}
export function NumberInput({value,label,onChange,min,max,step}:{value:number;label:string;onChange:(n:number)=>void;min?:number;max?:number;step?:number}){
  return <label style={{display:'inline-flex',alignItems:'center',gap:6,fontSize:13,color:sub}}>{label}
    <input type="number" aria-label={label} key={String(value)} defaultValue={value} min={min} max={max} step={step??'any'}
      style={{width:Math.min(116,Math.max(72,String(value).length*9+34)),border:'1px solid '+line,borderRadius:6,color:ink,background:'transparent',font:'inherit',minHeight:34,padding:'2px 4px'}}
      onKeyDown={e=>{if(e.key==='Enter')e.currentTarget.blur()}}
      onBlur={e=>{const el=e.currentTarget;if(Number.isFinite(el.valueAsNumber)&&el.validity.valid&&el.valueAsNumber!==value)onChange(el.valueAsNumber);el.value=String(value)}}/>
  </label>
}
export interface Bounds { left:number; right:number; bottom:number; top:number }
export interface Grid extends Bounds {
  w:number;h:number;l:number;r:number;t:number;b:number
  X:(v:number)=>number;Y:(v:number)=>number
  valX:(px:number)=>number;valY:(px:number)=>number
  dx:number;dy:number
}
export const span=(a:number,b:number,pad=.08):[number,number]=>{
  const d=a===b?Math.max(1,Math.abs(a)/4):(b-a)*pad
  return [a-d,b+d]
}
export const toScreen=(g:Grid,[x,y]:XY):XY=>[g.X(x),g.Y(y)]
export function grid(w:number,h:number,box:Bounds,equal=false):Grid {
  const l=w<400?36:49,r=w-20,t=22,b=h-29
  let {left,right,top,bottom}=box
  const zx=(r-l)/(right-left),zy=(b-t)/(top-bottom)
  if(equal){
    const z=Math.min(zx,zy),xpad=((r-l)/z-(right-left))/2,ypad=((b-t)/z-(top-bottom))/2
    left-=xpad;right+=xpad;bottom-=ypad;top+=ypad
  }
  const dx=equal?Math.min(zx,zy):zx,dy=equal?Math.min(zx,zy):zy
  return {w,h,l,r,t,b,left,right,bottom,top,dx,dy,
    X:x=>l+(x-left)*dx,Y:y=>b-(y-bottom)*dy,
    valX:px=>left+(px-l)/dx,valY:py=>bottom+(b-py)/dy}
}
export function ticks(min:number,max:number,count:number):number[]{
  const step=(max-min)/Math.max(1,count)
  if(!Number.isFinite(step)||step<=0)return []
  const size=10**Math.floor(Math.log10(step))
  const unit=([1,2,2.5,5,10].find(s=>s*size>=step)??10)*size
  const start=Math.ceil(min/unit)
  return [...new Set(Array.from({length:Math.max(0,Math.min(14,Math.floor(max/unit)-start+1))},(_,i)=>Number(((start+i)*unit).toPrecision(15))))]
}
const tickWidth=(s:string)=>s.length*7.4+5
function axisNumbers(values:number[]){
  // Keep adjacent marks distinct when zoomed in far from zero.
  const step=values.length>1?values[1]!-values[0]!:Infinity
  let digits=5
  while(digits<15&&values.some(v=>Math.abs(v-Number(v.toPrecision(digits)))>step*.001))digits++
  return (v:number)=>num(v,digits)
}
export function Axes({g,xLabel='x',yLabel='y'}:{g:Grid;xLabel?:string;yLabel?:string}){
  const {X,Y,l,r,t,b,left,right,bottom,top}=g
  const Xticks=ticks(left,right,(r-l)/52),Yticks=ticks(bottom,top,(b-t)/(g.h<160?26:39))
  const zx=clamp(X(0),l,r),zy=clamp(Y(0),t,b)
  const xLabelFor=axisNumbers(Xticks),yLabelFor=axisNumbers(Yticks)
  const extraLong=Yticks.some(y=>tickWidth(yLabelFor(y))>l)
  let last=-Infinity
  return <g aria-hidden style={font}>
    {Xticks.map(v=>{
      const x=X(v),name=xLabelFor(v),half=tickWidth(name)/2
      const center=clamp(x,half,g.w-half),show=center-half>last+5
      if(show)last=center+half
      return <g key={v}>
        <path stroke={mix(line,58)} d={'M'+x+' '+t+'V'+b}/>
        {show&&<text x={center} y={b+20} fill={sub} textAnchor="middle">{name}</text>}
      </g>})}
    {Yticks.map(v=><g key={v}>
      <path stroke={mix(line,58)} d={'M'+l+' '+Y(v)+'H'+r}/>
      <text x={extraLong?2:l-7} y={Y(v)+4} textAnchor={extraLong?'start':'end'} fill={sub} stroke={paper} strokeWidth={3} paintOrder="stroke">{yLabelFor(v)}</text>
    </g>)}
    <path d={`M${l} ${zy}H${r+6}m-5 -3 5 3-5 3M${zx} ${b}V${t-5}m-3 5 3-5 3 5`} fill="none" stroke={sub} strokeWidth={1.1} opacity={.78}/>
    <text x={Math.min(g.w-10,zx+9)} y={12} textAnchor={zx>g.w/2?'end':'start'} fill={ink} fontStyle="italic">{yLabel}</text>
    <text x={r+13} y={zy-7} textAnchor="end" fill={ink} fontStyle="italic">{xLabel}</text>
  </g>
}
export function Board({g,name,children,over,xLabel,yLabel,axes=true}:{axes?:boolean;g:Grid;name:string;children:ReactNode;over?:ReactNode;xLabel?:string;yLabel?:string}){
  const uid=useId().replace(/[^a-zA-Z0-9_-]/g,'')+'-mframe'
  return <svg viewBox={`0 0 ${g.w} ${g.h}`} width="100%" style={{display:'block',overflow:'visible',userSelect:'none'}} aria-label={name}>
    <defs><clipPath id={uid}><rect x={g.l-.7} y={g.t-.7} width={g.r-g.l+1.4} height={g.b-g.t+1.4}/></clipPath></defs>
    {axes&&<Axes g={g} xLabel={xLabel??'x'} yLabel={yLabel??'y'}/>}
    <g clipPath={'url(#'+uid+')'}>{children}</g>{over}
  </svg>
}
export function Arrow({a,b,c,dashed=false,thin=false}:{a:XY;b:XY;c:string;dashed?:boolean;thin?:boolean}){
  const dx=b[0]-a[0],dy=b[1]-a[1],d=Math.hypot(dx,dy)
  if(d<1)return <circle cx={b[0]} cy={b[1]} r={3} fill={c}/>
  const size=Math.min(d/3,thin?7:10),x=dx/d,y=dy/d
  return <g transform={`translate(${a.join(' ')}) rotate(${Math.atan2(y,x)*180/Math.PI})`}>
    <path d={'M0 0H'+(d-size*.68)} stroke={c} strokeWidth={thin?1.7:2.7} strokeDasharray={dashed?'5 4':undefined}/>
    <path d={`M${d} 0l${-size} ${-size*.45}v${size*.9}Z`} fill={c}/>
  </g>
}
// Authored coordinates belong to the initial drawing. Only the name survives
// a drag or a revision; every visible coordinate comes from the current frame.
const scalar=String.raw`[−+-]?\s*(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][−+-]?\d+)?`
const coordinate=new RegExp(String.raw`[（(]\s*${scalar}\s*[,，]\s*${scalar}\s*[)）]`,'g')
export function pointName(label:string){
  const raw=label.replace(/\$|\\(?:left|right)\b|\\[,;! ]/g,'').replace(/-(?=\s*[\d.])/g,'−').replace(/[０-９．＋－]/g,s=>s.normalize('NFKC'))
  const name=raw.replace(coordinate,'')
  return name===raw?raw:name.replace(/\s*[:：=＝]?\s*$/,'').trim()
}

export interface Tag {x:number;y:number;text:string;c:string;id:string;up?:boolean|undefined;near?:((width:number)=>XY[])|undefined}
// Segment and text box overlap only if their projections overlap along both
// axes and the segment's normal. Include the small stroke behind the glyphs.
function cuts([[x,y],[u,v]]:[XY,XY],left:number,baseline:number,width:number){
  const cx=left+width/2,cy=baseline-5,rx=width/2+3,ry=11
  if(Math.max(x,u)<cx-rx||Math.min(x,u)>cx+rx||Math.max(y,v)<cy-ry||Math.min(y,v)>cy+ry)return false
  return Math.abs((v-y)*(cx-x)-(u-x)*(cy-y))<=Math.abs(v-y)*rx+Math.abs(u-x)*ry
}
export function Tags({tags,w,h,strokes=[]}:{tags:Tag[];w:number;h:number;strokes?:[XY,XY][]}){
  const boxes:number[][]=tags.map(t=>[t.x-5,t.y-5,t.x+5,t.y+5])
  return <g aria-hidden style={{...font,fontWeight:560,pointerEvents:'none'}}>
    {tags.map(({x,y,text,c,id,up,near},i)=>{
      const width=[...text].reduce((len,t)=>len+(/[^\x00-\xff]/.test(t)?13:7.5),0)+4
      if(!text||width>w-8||x<-1||x>w+1||y<-1||y>h+1)return null
      let candidate:XY|undefined,best=Infinity
      for(const [ox,oy] of [...(near?.(width)??[]),[10,-10],[10,18],[-width-8,-10],[-width-8,18],[-width/2,-15],[-width/2,24],[8,-28],[8,35]] as XY[]){
        const a=x+ox,b=y+(up===false?6-oy:oy)
        if(a<3||a+width>w-2||b<14||b>h-3)continue
        if(boxes.some(box=>a<box[2]!&&a+width>box[0]!&&b-14<box[3]!&&b+4>box[1]!))continue
        const hits=strokes.reduce((count,s)=>count+Number(cuts(s,a,b,width)),0)
        if(hits<best){candidate=[a,b];best=hits}
        if(!best)break
      }
      if(!candidate)return null
      const [a,b]=candidate
      boxes.push([a-4,b-16,a+width+4,b+6])
      return <text key={i} x={a} y={b} data-chalk-id={id} fill={c} stroke={paper} strokeWidth={4} paintOrder="stroke">{text}</text>
    })}
  </g>
}
export interface HandleProps {
  id:string;x:number;y:number;c:string;name:string;value:number
  move?:((x:number,y:number,keys:boolean)=>void)|undefined
  pick?:((id:string)=>void)|undefined
  visible?:boolean|undefined
}
export function Handle({id,x,y,c,name,move,pick,visible=true}:HandleProps){
  const active=useRef<number|null>(null)
  const shift=(e:PointerEvent<SVGGElement>)=>{
    if(!move||active.current!==e.pointerId)return
    const m=e.currentTarget.ownerSVGElement?.getScreenCTM()
    if(!m)return
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse())
    move(p.x,p.y,false)
  }
  const press=(e:KeyboardEvent<SVGGElement>)=>{
    if(!move)return
    const step=e.shiftKey?5:1
    const arrow=({ArrowLeft:[-step,0],ArrowRight:[step,0],ArrowUp:[0,step],ArrowDown:[0,-step]} as Record<string,XY>)[e.key]
    if(!arrow)return
    e.preventDefault();e.stopPropagation();move(...arrow,true)
  }
  return <g data-chalk-id={id} aria-label={name} role={move?'button':'img'} tabIndex={move?0:undefined}
    transform={`translate(${x} ${y})`} style={move?{cursor:'grab',touchAction:'none'}:undefined}
    onKeyDown={press} onClick={()=>pick?.(id)}
    onPointerDown={e=>{if(move){e.stopPropagation();e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);active.current=e.pointerId}}}
    onLostPointerCapture={()=>{active.current=null}} onPointerMove={shift}
    onPointerUp={e=>{if(active.current===e.pointerId){active.current=null;e.currentTarget.releasePointerCapture(e.pointerId)}}}>
    {visible&&<><circle r={move?7.4:4.9} fill={paper} stroke={c} strokeWidth={move?2.5:2}/>
      <circle r={move?3.1:2.2} fill={c}/></>}
    {move&&<circle fill="transparent" r={17}/>}
  </g>
}
export const sliderStep=(size:number)=>10**Math.floor(Math.log10(Math.max(1e-12,size/32)))
export const round=(n:number,scale:number)=>Number((Math.round(n/scale)*scale).toPrecision(12))

/** Keep the prediction surface empty until the learner places a mark. */
export function Place({x,y,w,h,label,move}:{x:number;y:number;w:number;h:number;label:string;move:(x:number,y:number,arrow:number)=>void}){
  const active=useRef<number|null>(null)
  function read(e:PointerEvent<SVGRectElement>){
    const matrix=e.currentTarget.ownerSVGElement?.getScreenCTM()
    if(!matrix)return
    const local=new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse())
    move(clamp(local.x,x,x+w),clamp(local.y,y,y+h),0)
  }
  return <rect x={x} y={y} width={w} height={h} fill="transparent" tabIndex={0} role="button" aria-label={label}
    style={{touchAction:'none',cursor:'crosshair'}}
    onPointerDown={e=>{e.stopPropagation();active.current=e.pointerId;e.currentTarget.setPointerCapture(e.pointerId);read(e)}}
    onPointerMove={e=>{if(active.current===e.pointerId)read(e)}}
    onPointerUp={e=>{active.current=null;e.currentTarget.releasePointerCapture(e.pointerId)}}
    onLostPointerCapture={()=>{active.current=null}}
    onKeyDown={e=>{
      const dir=e.key==='ArrowUp'||e.key==='ArrowRight'?1:e.key==='ArrowDown'||e.key==='ArrowLeft'?-1:0
      if(dir){e.preventDefault();e.stopPropagation();move(x+w/2,y+h/2,dir)}
    }}/>
}
