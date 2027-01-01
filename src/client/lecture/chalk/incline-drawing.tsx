import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { Label } from '../../ui/label.js'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { num, rad, say, solve, type Frame, type Ramp } from '../../../model/lecture/chalk/incline-model.js'
import { force, geometry, phase, speed } from '../../../model/lecture/chalk/incline-report.js'
import type { Edit } from '../../../model/lecture/chalk/incline-revise.js'

export const ink='var(--chalk-ink,#252f46)',sub='var(--chalk-sub,#536480)',line='var(--chalk-line,#d1d9e8)'
export const paper='var(--chalk-paper,#fff)',blue='var(--chalk-blue,#4d6bfe)',hot='var(--chalk-hot,#b85122)',green='var(--chalk-green,#087665)'
export interface Data extends ChalkViewProps,Frame {
  width:number
  change?:(patch:Edit)=>void
}
type Point={x:number;y:number}
type Arrow={name:string;from:Point;to:Point;color:string;dash?:string;label:string;thin?:boolean}
function along(p:Point,a:Point,d:number){return {x:p.x+d*a.x,y:p.y+d*a.y}}
function clamp(x:number,a:number,b:number){return Math.max(a,Math.min(b,x))}
function unit(a:number){return {x:Math.cos(a),y:-Math.sin(a)}}
const vertical={x:0,y:1}
export function tilt(r:Ramp,a:number):Edit{
  const next=clamp(a,0,89.999999)
  // Keep attached variables intact: a learner's drag edits fields, never replaces the object.
  const c={id:r.plane.id,angle:next,...r.plane.sin!==undefined?{sin:Math.sin(next*rad)}:{},
    ...r.plane.cos!==undefined?{cos:Math.cos(next*rad)}:{},...r.plane.tan!==undefined?{tan:Math.tan(next*rad)}:{}}
  return {set:[c],focus:[r.plane.id]}
}
function silhouette(d:Data){
  const {ramp:r}=d
  if(d.hidden)return r.state==='rest'?0:r.state==='up'?-1:1
  if(r.state==='rest')return r.decision==='slide'&&r.time!==0?1+2*d.position:0
  if(d.turn===undefined&&r.time===undefined)return 0
  if(r.state==='down')return 1+2*d.position
  let min=0,max=1
  if(r.time!==undefined&&d.extent&&d.turn!==undefined&&d.stopDistance!==undefined&&d.stopTime!==undefined&&
    r.decision==='slide'&&r.g!==undefined&&r.down!==undefined){
    max=d.stopDistance/d.extent
    min=Math.min(0,(d.stopDistance+r.down*r.g*(r.time-d.stopTime)**2/2)/d.extent)
  }
  return max>min?clamp(2*(d.position-min)/(max-min)-1,-1,1):0
}
function vector(a:Arrow){
  const dx=a.to.x-a.from.x,dy=a.to.y-a.from.y
  const length=Math.hypot(dx,dy)
  const k=Math.min(length*.55,a.thin?6.2:8)
  return <g key={a.name} aria-label={a.label}
    transform={`translate(${a.from.x} ${a.from.y}) rotate(${Math.atan2(dy,dx)/rad})`}>
    <line x1={0} x2={length-.58*k} y1={0} y2={0} stroke={a.color} strokeWidth={a.thin?1.7:2.5} strokeDasharray={a.dash}/>
    <path d={`M${length} 0l${-k} ${-.57*k}v${1.14*k}Z`} fill={a.color}/>
  </g>
}
type Rect={x:number;y:number;w:number;h:number}
function overlap(a:Rect,b:Rect){
  const dx=(a.w+b.w)/2-Math.abs(a.x-b.x),dy=(a.h+b.h)/2-Math.abs(a.y-b.y)
  return Math.max(0,dx)*Math.max(0,dy)
}
function labels(arrows:Arrow[],w:number,h:number,blocked:Rect[]){
  // Search a small halo around each tip. Penalize either text or a line running through a name.
  const paths=arrows.flatMap(({from,to})=>Array.from({length:12},(_,i)=>({
    x:from.x+(to.x-from.x)*i/11,y:from.y+(to.y-from.y)*i/11,w:5,h:5,
  })))
  const used=blocked.slice()
  return arrows.map(a=>{
    const angle=Math.atan2(a.from.y-a.to.y,a.to.x-a.from.x)
    let best=-Infinity
    let chosen:Rect={...a.to,w:0,h:0}
    for(const rotation of [0,.9,-.9,1.57,-1.57,2.2,-2.2,Math.PI]){
      for(const radius of [13,19,28,35]){
        const p=along(a.to,unit(angle+rotation),radius)
        const box={...p,w:a.name.length>1?29:19,h:19}
        if(p.x<box.w/2||p.x>w-box.w/2||p.y<10||p.y>h-10)continue
        const score=-radius-2*Math.abs(rotation)-30*used.reduce((s,q)=>s+overlap(q,box),0)
          -paths.reduce((s,q)=>s+overlap(q,box),0)
        if(score>best){best=score;chosen=box}
      }
    }
    if(!chosen.w)return null
    used.push(chosen)
    return <text key={a.name} x={chosen.x} y={chosen.y+4} textAnchor="middle"
      fill={a.color} stroke={paper} strokeWidth="3.5" paintOrder="stroke" fontSize="15" fontWeight="600"><Label text={a.name.replace(/(?<=^G)[∥⊥]$/,'_($&)')}/></text>
  })
}
type Drag=PointerEvent<SVGCircleElement>
function Grip({d,c,tip}:{d:Data;c:Point;tip:Point}){
  const {change,ramp:r,zh}=d,z=say(zh)
  const handle=useRef<SVGCircleElement>(null)
  const live=!!change&&!d.hidden
  useEffect(()=>{
    const grip=handle.current
    if(!grip||!live)return
    // Some mobile browsers ignore touch-action on SVG shapes. Capture only
    // a one-finger tilt that started on the handle. Keep page scrolling elsewhere.
    const tiltDrag=(e:TouchEvent)=>{if(e.cancelable&&e.touches.length===1)e.preventDefault()}
    grip.addEventListener('touchmove',tiltDrag,{passive:false})
    return ()=>grip.removeEventListener('touchmove',tiltDrag)
  },[live])
  if(!change||d.hidden)return null
  const move=(a:number)=>change(tilt(r,clamp(a,0,89.9)))
  function shift(e:Drag){
    const bbox=e.currentTarget.ownerSVGElement?.getScreenCTM()
    if(!bbox)return
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(bbox.inverse())
    if(Math.hypot(c.y-p.y,p.x-c.x)<20)return
    const a=Math.atan2(Math.max(0,c.y-p.y),Math.max(0,p.x-c.x))/rad
    move(Math.round(a*2)/2)
  }
  function keyboard(e:KeyboardEvent<SVGCircleElement>){
    const inc=e.shiftKey?5:.5
    const a=e.key==='Home'?0:e.key==='End'?89.9:/^Arrow(Up|Right)$/.test(e.key)?r.angle+inc:
      /^Arrow(Down|Left)$/.test(e.key)?r.angle-inc:undefined
    if(a===undefined)return
    e.stopPropagation();e.preventDefault();move(a)
  }
  return <g>
    <circle {...{cx:tip.x,cy:tip.y}} r="9" stroke={blue} strokeWidth="2" fill={paper}/>
    <path d={`M${tip.x-4} ${tip.y-1}l4 -3 4 3M${tip.x-4} ${tip.y+1}l4 3 4 -3`}
      stroke={blue} strokeWidth="1.5" fill="none"/>
    <circle ref={handle} cx={tip.x} cy={tip.y} r="18" fill="transparent" role="slider" aria-label={z('拖动斜面倾角','Adjust slope angle')}
      aria-valuenow={r.angle} aria-valuetext={num(r.angle)+'°'} aria-valuemin={0} aria-valuemax={90}
      tabIndex={0} style={{cursor:'grab',touchAction:'none'}} onKeyDown={keyboard}
      onPointerDown={e=>{if(e.button===0&&e.isPrimary){e.currentTarget.setPointerCapture?.(e.pointerId);e.currentTarget.focus({preventScroll:true});e.stopPropagation()}}}
      onPointerMove={e=>{if(e.currentTarget.hasPointerCapture?.(e.pointerId))shift(e)}}/>
  </g>
}
export function Drawing({d}:{d:Data}){
  const {ramp:r,width:w,zh,hidden}=d,z=say(zh)
  const roomy=w>=380,h=w<=240?208:roomy?300:245
  const theta=Math.atan2(r.sin,r.cos)
  const T=unit(theta),N=unit(theta+Math.PI/2)
  const c={x:w/2,y:h/2+9}
  const extent=Math.min((c.x-7)/Math.max(T.x,1e-12),(h-c.y-11)/Math.max(-T.y,1e-12))
  const span=Math.max(12,Math.min((w/2-77)/Math.max(.01,T.x),(h/2-(roomy?104:80))/Math.max(.01,-T.y),extent-64,152))
  const foot=along(c,T,span*silhouette(d)),origin=along(foot,N,17)
  const a=along(c,T,-extent),grip=along(c,T,extent-14)
  const half=w<230?19:roomy?28:24
  const pad=hidden||d.stage!=='unknown'
  let base=Math.max(1,r.kinetic??0)
  if(!hidden&&d.peer){
    try{base=Math.max(base,solve(d.peer).ramp.kinetic??0)}catch{ /* A missing peer never hides the main drawing. */ }
  }
  const scale=(w<232?43:roomy?84:57)/base
  const arrows:Arrow[]=[],tags:Arrow[]=[]
  const display=(name:string,from:Point,axis:Point,k:number,color:string,label:string,thin=false,dash='')=>{
    if(Math.abs(k)>1e-12)arrows.push({name,from,to:along(from,axis,k),color,label,thin,dash})
  }
  const stage=hidden?r.state:d.stage
  const contact=stage==='turn'||stage==='unknown'
  const slide=stage==='up'||stage==='down'
  const v=stage==='up'?1:-1
  if(slide){
    const size=hidden?1:d.relative===undefined?1:Math.min(1,Math.abs(d.relative))
    if(size)display('v',along(along(origin,N,22),T,v*4),T,v*(10+25*size),blue,
      hidden?z('初速度方向','Initial direction'):speed(d,zh))
  }
  if(!hidden){
    const f=contact?r.sin:d.friction
    if(f!==undefined)display(contact?z('需','req'):stage==='rest'?'fₛ':'fₖ',along(foot,N,5),T,f*scale,hot,
      (contact?z('保持静止需要 ','Required to stay at rest '):z('摩擦力 ','Friction '))+force(r,Math.abs(f)),false,contact?'4 3':'')
    display('G∥',origin,T,-r.sin*scale,green,z('沿坡重力分量 ','Weight along slope ')+force(r,r.sin))
    display('N',origin,N,r.cos*scale,sub,z('支持力 ','Normal force ')+force(r,r.cos),true)
    if(r.sin>.12&&r.cos>.12)tags.push({name:'G⊥',from:along(origin,T,-r.sin*scale),to:along(origin,vertical,scale),color:green,label:z('垂直斜面的重力分量 ','Weight into the slope ')+force(r,r.cos),dash:'3 3',thin:true})
    display('G',origin,vertical,scale,ink,z('重力 ','Weight ')+force(r,1),true,r.angle>76?'3 3':'')
  }
  const xCorner=along(origin,T,-r.sin*scale)
  const bottom=along(origin,vertical,scale)
  const dotted=(from:Point,to:Point)=>`M${from.x} ${from.y}L${to.x} ${to.y}`
  const heading=hidden?z('斜面与物体的初始状态','Block and ramp at launch'):phase(d,zh)
  const occupied=[{...origin,w:half*2+5,h:33},{...grip,w:22,h:22}]
  return <svg viewBox={`0 0 ${w} ${h}`} width="100%" height={h} style={{display:'block',overflow:'hidden'}}
    role={d.change?'group':'img'} aria-label={heading+' · '+geometry(r)}>
    <g data-chalk-id={r.plane.id} transform={`translate(${c.x} ${c.y}) rotate(${-theta/rad})`}>
      <rect x={-extent} y={0} width={2*extent} height={11} fill={sub} fillOpacity=".06"/>
      {Array.from({length:Math.floor((2*extent-8)/9)},(_,i)=>{
        const x=-extent+8+i*9
        return <path key={i} d={`M${x} 2l-6 7`} stroke={sub} strokeOpacity=".35" strokeWidth="1.2"/>
      })}
      <path d={`M${-extent} 0H${extent}`} stroke={ink} strokeWidth="2.6" strokeLinecap="round"/>
    </g>
    <g fill="none" stroke={sub}>
      {r.angle>6&&<path d={`M${a.x} ${a.y}h42`} strokeDasharray="3 3"/>}
      {r.angle>6&&<path d={`M${a.x+22} ${a.y}A22 22 0 0 0 ${a.x+22*T.x} ${a.y+22*T.y}`} strokeWidth="1.2"/>}
    </g>
    <g data-chalk-id={r.block.id} aria-label={r.block.id+' · '+heading} opacity={pad?1:.55}
      transform={`translate(${foot.x} ${foot.y}) rotate(${-theta/rad})`}>
      <rect x={-half} y={-33} width={half*2} height={32} rx="4" fill={paper} stroke={ink} strokeWidth="1.9"/>
      <rect x={-half+1} y={-32} width={half*2-2} height={30} rx="3" fill={blue} fillOpacity=".13"/>
      <path d={`M${-half+2} -9h${half*2-4}v6h${-2*half+4}Z`} fill={blue} fillOpacity=".16"/>
      <path d={`M${-half+4} -29h10m3 0h3`} stroke={paper} strokeWidth="2" strokeLinecap="round"/>
      {Array.from({length:13},(_,i)=><circle key={i} r=".85" fill={blue} fillOpacity=".55"
        cx={half-4-3*(i%3)} cy={-6-Math.floor(i/3)*3}/>)}
    </g>
    {tags.length>0?<g opacity=".8">{tags.map(vector)}</g>:!hidden&&r.sin>0&&<path d={dotted(xCorner,bottom)} fill="none" stroke={green} strokeDasharray="3 3" strokeWidth="1.3" opacity=".74"/>}
    <g data-chalk-id={r.block.id}>
      {arrows.filter(a=>a.color!==hot).map(vector)}
      {arrows.filter(a=>a.color===hot).map(vector)}
      {!hidden&&<circle cx={origin.x} cy={origin.y} r="3.3" fill={ink} stroke={paper} strokeWidth="1"/>}
      {labels([...arrows,...tags],w,h,occupied)}
    </g>
    <Grip d={d} c={c} tip={grip}/>
  </svg>
}
