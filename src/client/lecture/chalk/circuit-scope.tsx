import { useRef } from 'react'
import type { PointerEvent } from 'react'
import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { resistorAt, seriesRC } from '../../../model/lecture/chalk/circuit-rc.js'
import { chargeAt, solve } from '../../../model/lecture/chalk/circuit-solve.js'
import { format, metric } from '../../../model/lecture/chalk/circuit-net.js'
import { Label, blue, hot, line, paper, sub } from './circuit-parts.js'
import type { DiagramProps } from './circuit-parts.js'

interface Curve {
  label:string; xName:string; xUnit:string; lo:number; hi:number; x:number
  source?:string | undefined
  voltageId?:string | undefined
  marker?:{x:number;name:string} | undefined
  map:(v:number)=>number; undo:(v:number)=>number
  fn:(x:number)=>number
  current:string
}
const identity=(v:number)=>v

function trace(d:DiagramProps,scene:ChalkViewProps['scene']):Curve|undefined{
  const {s,zh}=d,{rc,net}=s
  if(rc){
    const compressed=rc.span>20*rc.tau
    const map=compressed?(x:number)=>Math.log1p(x/rc.tau):identity
    const undo=compressed?(v:number)=>rc.tau*Math.expm1(v):identity
    // When a series resistor is selected, the drop on R falls while the voltage
    // on C rises. A parallel or branched circuit must keep its original C trace.
    const loop=d.active.kind==='resistor'?seriesRC(s):undefined
    const label=loop?loop.r.id+(zh?' 电压 / V':' voltage / V'):zh?'电容电压 / V':'Capacitor voltage / V'
    return {label,voltageId:loop?.r.id??net.cap?.id,xName:compressed?(zh?'时间 / s（对数压缩）':'Time / s (log scale)'):(zh?'时间 / s':'Time / s'),xUnit:'s',
      lo:0,hi:rc.span,x:rc.time,map,undo,fn:t=>loop?resistorAt(loop,t):chargeAt(rc,t),
      current:'t = '+metric(rc.time,'s'),marker:{x:rc.tau,name:'τ'}}
  }
  if(!s.amplifier||!net.amp)return
  const inputs=net.edges.filter(p=>p.kind==='source'||p.kind==='current')
  const input=inputs[0]
  if(!input||input.kind!=='source'||inputs.length!==1)return
  const {low,high}=net.amp
  const gain=input.value!==0?s.amplifier.ideal/input.value:solve({...scene,parts:scene.parts.map(p=>p.id===input.id?{...p,value:1}:p)}).amplifier!.ideal
  if(!Number.isFinite(gain)||Math.abs(gain)<1e-10)return
  const extent=Math.max(Math.abs(input.value)*1.18,Number.isFinite(high)?Math.max(Math.abs(low/gain),Math.abs(high/gain))*1.4:input.value===0?1:0)
  const span=Math.min(1e6,extent)
  return {label:zh?'输出电压 / V':'Output voltage / V',xName:zh?'输入电压 / V':'Input voltage / V',xUnit:'V',
    lo:-span,hi:span,x:input.value,map:identity,undo:identity,source:input.id,
    current:'Uᵢ = '+metric(input.value,'V'),fn:x=>Math.min(high,Math.max(low,x*gain))}
}

export function Trace({d,scene,edit,guess}:{d:DiagramProps;scene:ChalkViewProps['scene'];edit:ChalkViewProps['edit'];guess:ChalkViewProps['guess']}){
  const svg=useRef<SVGSVGElement>(null)
  if(d.hidden)return null
  const c=trace(d,scene)
  if(!c)return null
  const W=d.narrow?310:406,H=166
  const left=65,right=W-22,top=37,bottom=112
  const span=c.map(c.hi)-c.map(c.lo)
  const project=(x:number)=>left+(c.map(x)-c.map(c.lo))/span*(right-left)
  const unproject=(x:number)=>c.undo(c.map(c.lo)+Math.max(0,Math.min(1,(x-left)/(right-left)))*span)
  const points=Array.from({length:121},(_,i)=>{
    const x=left+i*(right-left)/120
    return {x,y:c.fn(unproject(x))}
  })
  const ys=points.map(pt=>pt.y)
  const low=Math.min(0,...ys),high=Math.max(0,...ys)
  const ymin=low===high?low-1:low,ymax=low===high?high+1:high
  const toY=(v:number)=>bottom-(v-ymin)/(ymax-ymin)*(bottom-top)
  const path=points.map((p,i)=>(i?'L':'M')+p.x.toFixed(3)+' '+toY(p.y).toFixed(3)).join('')
  const x=project(c.x),y=toY(c.fn(c.x))
  const tick=c.marker
  const vertical=project(0)
  const showGuess=guess!==undefined&&Number.isFinite(guess)&&d.s.net.quantity==='voltage'&&
    (d.s.net.target.id===c.voltageId||d.s.net.target===d.s.net.amp)&&guess>=ymin&&guess<=ymax
  const update=(val:number)=>{
    if(!edit)return
    const v=Math.max(c.lo,Math.min(c.hi,val))
    if(c.source)edit({set:[{id:c.source,value:Number(v.toPrecision(4))}]})
    else edit({at:Math.round(100*v/c.hi)})
  }
  const move=(e:PointerEvent<SVGRectElement>)=>{
    if(!edit||!e.currentTarget.hasPointerCapture(e.pointerId))return
    const m=svg.current?.getScreenCTM()
    if(m)update(unproject(new DOMPoint(e.clientX,e.clientY).matrixTransform(m.inverse()).x))
  }
  const heading=c.label+' · '+c.current+' · '+metric(c.fn(c.x),'V')
  return <svg ref={svg} viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={{height:'auto',width:'100%',display:'block',maxWidth:W*1.16,margin:'auto'}}
    role={edit?'group':'img'} aria-label={heading}>
    <Label x={7} y={13} align="start" text={c.label} bold color={sub}/>
    <Label x={W-7} y={13} align="end" text={c.current} size={13.5} color={blue}/>
    {[ymin,ymax].map(v=><g key={v}>
      <path d={`M${left} ${toY(v)}H${right}`} stroke={line} strokeDasharray="3 3"/>
      <Label x={left-7} y={toY(v)} text={metric(v,'V',3).replace(/ V$/,'')} size={13} align="end" color={sub}/>
    </g>)}
    <path d={`M${left} ${toY(0)}H${right}M${vertical} ${bottom}V${top}`} fill="none" stroke={sub} strokeWidth={1.2}/>
    {tick&&project(tick.x)>left+18&&project(tick.x)<right-40&&<g>
      <path d={`M${project(tick.x)} ${top}V${bottom}`} stroke={sub} strokeDasharray="4 4"/>
      <Label x={project(tick.x)} y={bottom+15} text={tick.name} color={sub}/>
    </g>}
    {c.source&&<Label x={vertical} y={bottom+15} text="0" size={13} color={sub}/>}
    <Label x={left} y={bottom+15} text={format(c.lo)} align="start" size={13} color={sub}/>
    <Label x={right} y={bottom+15} text={metric(c.hi,c.xUnit,4).replace(' '+c.xUnit,'')} align="end" size={13} color={sub}/>
    <Label x={right} y={bottom+40} text={c.xName} align="end" size={13} color={sub}/>
    <path d={path} stroke={blue} strokeWidth="2.35" fill="none" strokeLinecap="round"/>
    <path d={`M${x} ${bottom}V${y}H${left}`} fill="none" stroke={blue} strokeDasharray="4 3"/>
    <circle cx={x} cy={y} r={5.8} fill={blue} stroke={paper} strokeWidth={2}/>
    {showGuess&&<path d={`M${x} ${toY(guess)-6}l6 6 -6 6 -6 -6Z`} stroke={hot} strokeWidth={2} fill="none"/>}
    {edit&&<rect x={left-14} y={top-12} width={right-left+28} height={bottom-top+25} fill="transparent" role="slider" tabIndex={0}
      style={{touchAction:'none',cursor:'ew-resize'}} aria-label={c.xName}
      aria-valuenow={c.x} aria-valuetext={c.current} aria-valuemin={c.lo} aria-valuemax={c.hi}
      onPointerDown={e=>{if(e.button===0){e.currentTarget.setPointerCapture(e.pointerId);move(e)}}}
      onPointerMove={move}
      onKeyDown={e=>{
        const step=(c.hi-c.lo)/100
        const v:Record<string,number>={ArrowLeft:c.x-step,ArrowRight:c.x+step,ArrowUp:c.x+step,ArrowDown:c.x-step,Home:c.lo,End:c.hi}
        if(Object.hasOwn(v,e.key)){e.stopPropagation();e.preventDefault();update(v[e.key]!)}
      }}/>}
  </svg>
}
