import {useEffect,useId,useRef,useState,type PointerEvent as Stamp,type KeyboardEvent as Key} from 'react'
import type {ChalkViewProps} from '../../../model/lecture/chalk/types.js'
import {changePoint,components,preview,stepFor,update} from '../../../model/lecture/chalk/rig-edit.js'
import {add,angle,dot,isForce,length,mul,n,pt,sub,text,type Node,type XY} from '../../../model/lecture/chalk/rig-geo.js'
import {reading,solve} from '../../../model/lecture/chalk/rig-solve.js'
import {Controls,type Submit} from './rig-controls.js'
import {Drawing} from './rig-drawing.js'
import {Shaft} from './rig-hardware.js'
import {blue,hot,mix,paper,screen,setup,subtle,type Arrow,type Camera,type Layout} from './rig-layout.js'
import {Working} from './rig-math.js'
import {style} from './rig-style.js'

function into(v:Layout,svg:SVGSVGElement,e:Stamp){
  const raw=svg.createSVGPoint()
  raw.x=e.clientX
  raw.y=e.clientY
  const ctm=svg.getScreenCTM()
  if(!ctm)return pt()
  const current=raw.matrixTransform(ctm.inverse())
  return pt(current.x*v.W/svg.viewBox.baseVal.width,current.y*v.H/svg.viewBox.baseVal.height)
}
const clean=(x:number)=>Number(x.toPrecision(4))
function estimate(v:Layout,p:XY){
  const {r}=v
  if(r.ask==='arm')return clean(length(sub(p,v.origin))/v.scale)
  if(r.ask==='reaction'&&r.result&&!r.result.channel.c){
    const c=r.result.channel
    const value=dot(sub(p,v.map(c.a)),screen(c.f))/v.forceScale
    return clean(value)
  }
}
function Ghost({v,value,zh,hidden}:{v:Layout;value:number;zh:boolean;hidden:boolean}){
  const {r}=v,color=mix(blue,subtle,73)
  const textValue=(zh?'你的估计 ':'Estimate ')+n(value,4)
  if(r.ask==='arm'&&value>=0){
    const f=!hidden&&r.selected?.foot?v.map(r.selected.foot):undefined
    const vec=f?sub(f,v.origin):pt(1,0)
    const marker=add(v.origin,mul(vec,value*v.scale/(length(vec)||1)))
    return <g aria-label={textValue+' '+r.l}>
      <circle cx={v.origin.x} cy={v.origin.y} r={Math.min(1e4,value*v.scale)} fill="none"
        stroke={color} strokeDasharray="4 4" strokeWidth="1.7"/>
      <circle cx={marker.x} cy={marker.y} r="3.5" fill={paper} stroke={color} strokeWidth="1.7"/>
    </g>
  }
  if(r.ask==='reaction'&&r.result&&!r.result.channel.c){
    const c=r.result.channel,e=screen(c.f),b=v.map(c.a)
    const tail=add(b,mul(pt(-e.y,e.x),b.x>v.W*.5?-26:26)),tip=add(tail,mul(e,value*v.forceScale))
    return <g aria-label={textValue+' '+r.u}>
      <Shaft a={tail} b={tip} color={color} dash="3 3" hollow/>
    </g>
  }
  return null
}
function Compare({v,value,zh}:{v:Layout;value:number;zh:boolean}){
  const t=text(zh),r=v.r,x=reading(r)
  if(!x||r.ask==='balance')return null
  const d=value-x.value,near=Math.abs(d)<Math.max(1e-9,Math.abs(x.value)*.0005)
  const unit=' '+x.unit
  return <div className="grg-guess">
    <b>{t('你的估计 ','Your estimate ')+n(value)+unit}</b>
    <span>{near?t('与计算结果一致。','It matches the result.'):
      (d>0?t('偏大 ','Over by '):t('偏小 ','Under by '))+n(Math.abs(d),4)+unit}</span>
    {r.ask==='arm'&&!near&&<span>{t('圆刚好碰到作用线时，半径就是力臂。','When the circle just touches the line, its radius is the moment arm.')}</span>}
  </div>
}
type Grip={node:Node}|{force:Arrow}
interface Drag {v:Layout;cursor:XY;pointer:number;id:string;grip?:Grip}
const keyDir=(key:string,step:number)=>pt(key==='ArrowLeft'?-step:key==='ArrowRight'?step:0,
  key==='ArrowUp'?step:key==='ArrowDown'?-step:0)

export function View(props:ChalkViewProps){
  const {scene,zh,hidden,guess,pick,edit,predict}=props
  const id=useId().replace(/[^A-Za-z0-9_]/g,'')+'grg'
  const host=useRef<HTMLDivElement>(null),drag=useRef<Drag|undefined>(undefined)
  // Keep a single physical ruler from pointer-down to pointer-up. Refitting
  // to the moving perpendicular mid-gesture would move the underlying origin.
  const [hold,freeze]=useState<Camera>()
  const [size,width]=useState(props.narrow?325:650)
  const [selection,select]=useState(''),[warning,warn]=useState('')
  useEffect(()=>{
    const box=host.current
    if(!box)return
    const recalc=()=>{if(box.clientWidth)width(box.clientWidth)}
    recalc()
    if(typeof ResizeObserver==='undefined')return
    const observer=new ResizeObserver(recalc)
    observer.observe(box)
    return ()=>observer.disconnect()
  },[])
  const t=text(zh)
  let rig:ReturnType<typeof solve>
  try{rig=solve(scene)}catch(e){return <div role="alert">{e instanceof Error?e.message:t('请检查载荷与锚点。','Check loads and anchors.')}</div>}
  const r=rig,v=setup(r,props,size,hold)
  const movable=!!edit&&!hidden,canGuess=hidden&&!!predict&&(r.ask==='arm'||r.ask==='reaction'&&r.result&&!r.result.channel.c)
  const submit:Submit=make=>{
    if(!movable)return
    try{
      const patch=stepFor(r,update(scene,make()))
      solve(preview(scene,patch))
      warn('')
      edit!(patch)
    }catch(e){warn(e instanceof Error?e.message:t('检查数值。','Check these numbers.'))}
  }
  function begin(e:Stamp<SVGCircleElement>,grip:Grip,who:string){
    e.preventDefault()
    e.stopPropagation()
    const svg=e.currentTarget.ownerSVGElement!
    svg.setPointerCapture(e.pointerId)
    const handle='node'in grip?v.map(grip.node):grip.force.handle
    freeze(v.camera)
    drag.current={v,pointer:e.pointerId,id:who,grip,cursor:sub(into(v,svg,e),handle)}
    select(who)
    pick?.(who)
  }
  function push(e:Stamp<SVGSVGElement>){
    const state=drag.current
    if(!state||state.pointer!==e.pointerId)return
    e.preventDefault()
    const s=state.v,g=state.grip,pos=sub(into(s,e.currentTarget,e),state.cursor)
    if(!g){
      const value=estimate(s,pos)
      if(value!==undefined)predict?.(value)
    }else if('node'in g){
      const u=s.unmap(pos)
      const next=pt(clean(u.x),clean(u.y))
      submit(()=>({set:[changePoint(s.r,g.node,next)],focus:[g.node.id],at:r.end}))
    }else{
      const a=g.force,f=mul(screen(sub(pos,a.anchor)),(a.reverse?-1:1)/s.forceScale)
      submit(()=>({set:[components(a.load.p,clean(length(f)),clean(angle(f)))],focus:[a.load.id],at:r.end}))
    }
  }
  function start(e:Stamp<SVGSVGElement>){
    if(canGuess){
      e.preventDefault()
      e.currentTarget.setPointerCapture(e.pointerId)
      drag.current={v,pointer:e.pointerId,id:'',cursor:pt()}
      push(e)
    }else{
      const id=(e.target as Element).closest('[data-chalk-id]')?.getAttribute('data-chalk-id')
      if(id){
        pick?.(id)
        if(movable)select(id)
      }
    }
  }
  function release(){
    drag.current=undefined
    freeze(undefined)
  }
  function key(e:Key,grip:Grip){
    if(!e.key.startsWith('Arrow'))return
    e.preventDefault()
    e.stopPropagation()
    const delta=keyDir(e.key,e.shiftKey?.1:1)
    if('node'in grip){
      const p=grip.node,b=p.on?r.beams.find(x=>x.id===p.on):undefined
      const step=b?mul(b.axis,b.len*(delta.x+delta.y)/40):mul(delta,r.span/50)
      submit(()=>({set:[changePoint(r,p,add(p,step))],focus:[p.id],at:r.end}))
    }else{
      const a=grip.force.load,angle0=angle(a.force)
      const k=components(a.p,clean(a.magnitude*Math.max(0,1+delta.y*.05)),clean(angle0+delta.x*5))
      submit(()=>({set:[k],focus:[a.id],at:r.end}))
    }
  }
  const handle=(grip:Grip)=>{
    const node='node'in grip
    const who=node?grip.node.id:grip.force.load.id
    const p=node?v.map(grip.node):grip.force.handle
    const label=who+(node?t(' 拖动位置，方向键微调',' position, use arrow keys'):
      t(' 拖动力箭头，左右转向，上下调大小',' force, left/right turn and up/down change magnitude'))
    return <g key={(node?'n':'f')+who} data-chalk-id={who} className="grg-grip">
      <circle cx={p.x} cy={p.y} r={node?11:8} fill={paper} fillOpacity=".12" stroke={node?blue:hot}
        strokeWidth="1.4" strokeDasharray="2 2" pointerEvents="none"/>
      <circle cx={p.x} cy={p.y} r="15" fill="transparent" role="button" tabIndex={0}
        aria-label={label} onPointerDown={e=>begin(e,grip,who)} onKeyDown={e=>key(e,grip)}
        onFocus={()=>select(who)}/>
    </g>
  }
  return <div ref={host} className="grg-rig">
    <style>{style}</style>
    <svg width="100%" height={v.H} viewBox={`0 0 ${v.W} ${v.H}`} role="group"
      aria-label={t('平面受力图，矩心 ','Planar force diagram, moments about ')+r.origin.id}
      onPointerDown={start} onPointerMove={push}
      onPointerUp={release} onPointerCancel={release} onLostPointerCapture={release}
      style={{touchAction:movable||canGuess?'none':'pan-y',overflow:hold?'hidden':'visible'}}>
      {guess!==undefined&&<g clipPath={'url(#'+id+'clip)'}><Ghost {...{v,value:guess,zh,hidden}}/></g>}
      <Drawing {...{v,zh,uid:id}}/>
      {movable&&r.nodes.map(node=>handle({node}))}
      {movable&&v.arrows.filter(a=>isForce(a.load.p)&&!a.load.solved&&!a.load.p.to&&length(sub(a.tip,a.tail))>17)
        .map(force=>handle({force}))}
    </svg>
    <Working {...{v,zh,hidden}} invite={scene.guess}/>
    {!hidden&&guess!==undefined&&<Compare v={v} value={guess} zh={zh}/>}
    <div className="grg-model">{r.parts.some(p=>p.kind==='cable'&&!p.to)?t('只给了拉索方向，线长为示意 · 逆时针为正','Cable direction only · length schematic · CCW positive'):
      r.beams.length?t('平面刚体 · 杆自重另计 · 逆时针为正','Planar rigid body · self-weight only if given · CCW positive'):
      t('向右、向上为正 · 逆时针为正','Right, up and counterclockwise positive')}</div>
    {movable&&<Controls r={r} zh={zh} selected={selection} select={select} submit={submit}/>}
    {warning&&movable&&<div role="alert" className="grg-notice">{warning}</div>}
  </div>
}
