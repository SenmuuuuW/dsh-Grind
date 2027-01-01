import {useEffect,useLayoutEffect,useMemo,useRef,useState,type KeyboardEvent,type PointerEvent} from 'react'
import {add,basis,cross,dot,extent,letters,scale,unit,type World} from '../../../model/lecture/chalk/solid-space.js'
import {frameOf,section,type Section} from '../../../model/lecture/chalk/solid-section.js'
import {boreSize,dimensions,equation,sectionName,squared} from '../../../model/lecture/chalk/solid-explain.js'
import {pretty} from '../../../model/lecture/chalk/solid-space.js'
import {front,left,top,project,rotate,type Camera,type Viewport} from '../labs/drafting-camera.js'
import {fitWorld,hit,initial,paint} from './solid-paint.js'
import type {Mode} from './solid-ray.js'
import {CurveLines} from './solid-curve.js'
interface Props{
  w:World;zh:boolean;narrow:boolean;hidden:boolean;active:number[];editable:boolean
  pick:(id:number)=>void
}
interface Pane extends Props{
  f:Viewport;mode:Mode;label:string;moving?:boolean;orbit?:(c:Camera)=>void;busy?:(v:boolean)=>void
}
const useDraw=typeof window==='undefined'?useEffect:useLayoutEffect
const sub='var(--chalk-sub)'
function Compass({camera:c}:{camera:Camera}){
  return <svg className="sc-axes" viewBox="-36 -36 72 72" width={69} height={69} aria-hidden>
    {letters.map((letter,a)=>{
      const dx=c.right[a]!,dy=-c.up[a]!
      if(Math.hypot(dx,dy)<.24)return null
      return <g key={letter} stroke="none" fill={sub}>
        <line stroke={sub} x1={0} y1={0} x2={20*dx} y2={20*dy} strokeWidth={1.3}/>
        <text textAnchor="middle" x={30*dx} y={30*dy+4} fontSize={13}>{letter}</text>
      </g>
    })}
    <circle r={2} fill={sub}/>
  </svg>
}
function VertexMap({s,f,mode}:{s:Section;f:Viewport;mode:Mode}){
  if(s.points.length<3||s.body.holes.length)return null
  const dots=s.points.map(p=>project(f,p))
  if(dots.some(([x,y],i)=>x<11||x>f.w-11||y<11||y>f.h-11||
    dots.some(([a,b],j)=>j!==i&&Math.hypot(a-x,b-y)<28)))return null
  return <svg viewBox={`0 0 ${f.w} ${f.h}`} className="sc-links" aria-hidden>
    {dots.map(([x,y],j)=><g key={j}>
      <circle cx={x} cy={y} r={mode==='face'?8.6:10} fill="var(--chalk-paper)" stroke="var(--chalk-ink)" strokeWidth="1.4"/>
      <text textAnchor="middle" x={x} y={y+4.6} fontSize={mode==='face'?13:15} fill="var(--chalk-ink)">{j+1}</text>
    </g>)}
  </svg>
}

/** First-angle hidden bore lines. Endpoints come from the same finite hole
 * as the ray cast. In particular a blind bore never extends to the far face. */
function BoreLines({w,f}:{w:World;f:Viewport}){
  if(!w.bodies.some(b=>b.holes.length))return null
  return <svg className="sc-links" viewBox={`0 0 ${f.w} ${f.h}`} aria-hidden>
    {w.bodies.flatMap(b=>b.holes.map(h=>{
      const a=basis[h.a]!,along=dot(a,f.eye),r=h.r
      if(Math.abs(along)>.99){
        const [cx,cy]=project(f,h.center)
        const back=h.blind&&((h.part.side==='-')===(along>0))
        return back?<circle key={h.id} cx={cx} cy={cy} r={r*f.scale} fill="none" stroke="currentColor" strokeDasharray="4 3"/>:null
      }
      const v=scale(cross(a,f.eye),r)
      const pt=(side:number,edge:number)=>project(f,add(add(h.center,scale(a,side*h.size[h.a]/2)),scale(v,edge))).join(',')
      const blind=h.part.side==='-'?1:-1
      return <path key={h.id} fill="none" stroke="currentColor" strokeDasharray="4 3" strokeWidth={1.2}
        d={`M${pt(-1,-1)}L${pt(1,-1)}M${pt(-1,1)}L${pt(1,1)}`+(h.blind?`M${pt(blind,-1)}L${pt(blind,1)}`:'')}/>
    }))}
  </svg>
}
/** Choose the in-plane radius perpendicular to the line of sight. The two
 * legs remain perpendicular on screen, and all three endpoints lie on the
 * actual sphere or cutting plane in world space. Hidden lengths are dashed. */
function SphereRadii({w,f,s,zh}:{w:World;f:Viewport;s:Section;zh:boolean}){
  const p=w.plane!,c=s.body.center,offset=p.distance-dot(p.eye,c)
  if(!s.radius||s.body.part.kind!=='sphere')return null
  const tangent=cross(p.eye,f.eye)
  if(Math.hypot(...tangent)<.08)return null
  const h=add(c,scale(p.eye,offset))
  const [ox,oy]=project(f,c),[hx,hy]=project(f,h),[x,y]=project(f,add(h,scale(unit(tangent),s.radius)))
  const a=Math.hypot(hx-ox,hy-oy),b=Math.hypot(x-hx,y-hy)
  if(Math.min(a,b)<30)return null
  const dx=(x-hx)/b,dy=(y-hy)/b,ux=(ox-hx)/a,uy=(oy-hy)/a
  const ink='var(--chalk-ink)',paper='var(--chalk-paper)'
  const tag=(cx:number,cy:number,value:string)=><text x={cx} y={cy+5} fill={ink} stroke={paper} strokeWidth={4.5}
    paintOrder="stroke" textAnchor="middle" fontSize={16} fontStyle="italic">{value}</text>
  return <svg className="sc-links" viewBox={`0 0 ${f.w} ${f.h}`} role="img"
    aria-label={zh?'R 是球半径，d 是球心到切面的距离，r 是截圆半径。':'R is sphere radius, d is distance to the plane and r is section radius.'}>
    <path d={`M${ox},${oy}L${x},${y}L${hx},${hy}Z`} fill={paper} fillOpacity={.18} stroke={paper} strokeWidth={3.4}/>
    <path d={`M${x},${y}L${ox},${oy}L${hx},${hy}`} fill="none" stroke={ink} strokeWidth={1.8} strokeDasharray="4 3"/>
    <path d={`M${hx},${hy}L${x},${y}M${hx+dx*8},${hy+dy*8}l${ux*8},${uy*8}l${-dx*8},${-dy*8}`} fill="none" stroke={ink} strokeWidth={1.8}/>
    <circle cx={ox} cy={oy} r={3.6} fill={ink} stroke={paper}/>
    {tag((hx+x)/2-ux*13,(hy+y)/2-uy*13,'r')}
    {tag((hx+ox)/2-dx*14,(hy+oy)/2-dy*14,'d')}
    {tag((ox+x)/2+(dx+ux)*10,(oy+y)/2+(dy+uy)*10,'R')}
  </svg>
}
function Film(props:Pane){
  const {w,f,mode,active,orbit,busy,editable,moving,hidden}=props
  const canvas=useRef<HTMLCanvasElement>(null),down=useRef<{x:number;y:number;moved:boolean;id:number}|null>(null)
  const selected=active.join(',')
  useDraw(()=>{
    const el=canvas.current
    if(!el||typeof window==='undefined'||!window.CanvasRenderingContext2D)return
    const ctx=el.getContext('2d')
    if(!ctx)return
    const draw=()=>{
      const ratio=moving?.74:Math.max(1.4,Math.min(2.3,(window.devicePixelRatio||1)*el.clientWidth/f.w))
      const width=Math.round(f.w*ratio),height=Math.round(f.h*ratio)
      const ink=getComputedStyle(el).color.match(/\d+(?:\.\d+)?/g)
      const dark=ink?Number(ink[1])>143:false
      const frame=ctx.createImageData(width,height)
      paint(w,f,mode,active,frame.data,width,height,dark,moving,hidden)
      if(el.width!==width)el.width=width
      if(el.height!==height)el.height=height
      ctx.putImageData(frame,0,0)
    }
    draw()
    const observer=typeof ResizeObserver!=='undefined'?new ResizeObserver(()=>{
      if(getComputedStyle(el).color!==tone){tone=getComputedStyle(el).color;draw()}
    }):null
    let tone=getComputedStyle(el).color
    observer?.observe(el)
    const query=window.matchMedia?.('(prefers-color-scheme: dark)')
    query?.addEventListener('change',draw)
    return ()=>{observer?.disconnect();query?.removeEventListener('change',draw)}
  },[w,f,mode,moving,selected,hidden])
  const drag=editable&&!!orbit
  const start=(e:PointerEvent<HTMLCanvasElement>)=>{
    if(down.current||e.button!==0)return
    down.current={x:e.clientX,y:e.clientY,moved:false,id:e.pointerId}
    if(drag)e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move=(e:PointerEvent<HTMLCanvasElement>)=>{
    const d=down.current
    if(!d||d.id!==e.pointerId||!drag)return
    const x=e.clientX-d.x,y=e.clientY-d.y,l=Math.hypot(x,y)
    if(l<.25||(!d.moved&&l<3))return
    d.moved=true;d.x=e.clientX;d.y=e.clientY;busy?.(true)
    orbit(rotate(f,l*.6,y,x))
  }
  const finish=(e:PointerEvent<HTMLCanvasElement>)=>{
    const d=down.current
    if(!d||d.id!==e.pointerId)return
    down.current=null;busy?.(false)
    if(e.type!=='pointerup'||d.moved||Math.hypot(d.x-e.clientX,d.y-e.clientY)>6)return
    const rect=e.currentTarget.getBoundingClientRect()
    if(!rect.width||!rect.height)return
    const id=hit(w,f,hidden?'view':mode,(e.clientX-rect.left)*f.w/rect.width,(e.clientY-rect.top)*f.h/rect.height)
    if(id>=0)props.pick(id)
  }
  const key=(e:KeyboardEvent<HTMLCanvasElement>)=>{
    if(!drag)return
    const a=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].indexOf(e.key)
    if(a<0)return
    e.preventDefault();e.stopPropagation()
    orbit(rotate(f,e.shiftKey?2:12,[0,1,0,-1][a]!,[1,0,-1,0][a]!))
  }
  const p=w.plane
  const marked=!hidden&&mode!=='view'&&p&&w.bodies.length===1&&dot(p.eye,f.eye)>.08
  return <div className="sc-film">
    <canvas ref={canvas} role="img" width={f.w} height={f.h} aria-label={props.label}
      tabIndex={drag?0:undefined} style={{aspectRatio:`${f.w}/${f.h}`,touchAction:drag?'none':'pan-y',cursor:drag?'grab':'pointer'}}
      onPointerDown={start} onPointerMove={move} onPointerUp={finish} onPointerCancel={finish}
      onLostPointerCapture={finish} onPointerLeave={e=>{if(!drag)finish(e)}} onKeyDown={key}>
      {props.label}
    </canvas>
    {mode==='view'&&<BoreLines w={w} f={f}/>}
    {mode==='body'&&<Compass camera={f}/>}
    {mode==='body'&&!hidden&&w.bodies.length===1&&w.bodies[0]!.revolved&&<CurveLines w={w} f={f}/>}
    {marked&&mode==='body'&&<SphereRadii w={w} f={f} s={section(w.bodies[0]!,p)} zh={props.zh}/>}
    {marked&&<VertexMap s={section(w.bodies[0]!,p)} f={f} mode={mode}/>}
  </div>
}
export function MainView(props:Props){
  const {w,narrow,zh,editable,hidden}=props
  const [camera,turn]=useState<Camera>(),[zoom,setZoom]=useState(1),[moving,busy]=useState(false)
  const f=useMemo(()=>fitWorld(w,camera??initial(w),narrow?342:472,narrow?239:312,zoom),[w,camera,narrow,zoom])
  const label=w.bodies.map(b=>[dimensions(b,w.unit,zh),...b.holes.map(h=>boreSize(h,w.unit,zh))].join(' · ')).join(', ')
  return <div className="sc-main">
    <Film {...props} mode="body" f={f} moving={moving} orbit={turn} busy={busy}
      label={label+(w.plane?' · '+equation(w.plane):'')+(editable?(zh?'，方向键旋转':', arrow keys to rotate'):'')}/>
    {editable&&!hidden&&<div className="sc-nav">
      <small>{zh?'拖动旋转':'Drag to orbit'}</small>
      <button type="button" aria-label={zh?'缩小':'Zoom out'} disabled={zoom<=.6} onClick={()=>setZoom(Math.max(.6,zoom-.2))}>−</button>
      <button type="button" onClick={()=>{turn(undefined);setZoom(1)}}>{zh?'初始视角':'Reset view'}</button>
      <button type="button" aria-label={zh?'放大':'Zoom in'} disabled={zoom>=2.39} onClick={()=>setZoom(Math.min(2.4,zoom+.2))}>+</button>
    </div>}
  </div>
}

export function SectionView(props:Props){
  const {w,zh,narrow}=props,p=w.plane!
  const f=useMemo(()=>fitWorld(w,frameOf(p.eye),narrow?170:211,narrow?134:194,1.14),[w,p,narrow])
  const list=w.bodies.map(b=>section(b,p)),read=list.filter(q=>q.outline!=='empty')
  const face=read[0]??list[0]!,name=read.length>1?(zh?'各部件的截面':'Component sections'):sectionName(face,zh)
  const values=read.length?read:[face]
  return <div className="sc-section" data-chalk-id={p.part.id}>
    <Film {...props} mode="face" label={(zh?'正对切面，':'Cut face, ')+name} f={f}/>
    <div className="sc-values">
      <b>{name}</b>
      {values.map(s=><div key={s.body.id}>
        {read.length>1&&<span>{s.body.part.label??s.body.part.id} · </span>}
        {s.radius!==undefined&&!s.removed&&<span>{s.inner?'R':'r'} ≈ {pretty(s.radius)}{w.unit}<br/></span>}
        {s.inner&&<span>r ≈ {pretty(s.inner)}{w.unit}<br/></span>}
        {s.area!==undefined&&<span>{zh?'面积':'Area'} ≈ {pretty(s.area)}{squared(w.unit,zh)}</span>}
      </div>)}
    </div>
  </div>
}

export function ThreeViews(props:Props){
  const {w,narrow,zh}=props
  const views=useMemo(()=>{
    const width=narrow?145:167,height=narrow?102:120
    const list=[front,left,top]
    const sizes=list.map(c=>{
      const [x1,x2]=extent(w.bodies,c.right,true),[y1,y2]=extent(w.bodies,c.up,true)
      return Math.min(width/(x2-x1),height/(y2-y1))*.85
    })
    return list.map(c=>fitWorld(w,c,width,height,1,Math.min(...sizes)))
  },[w,narrow])
  const names=zh?['主视图','左视图','俯视图']:['Front','Left','Top']
  return <div className="sc-views">
    {views.map((f,i)=><div key={i}>
      <Film {...props} f={f} mode="view" label={names[i]!}/>
      <div>{names[i]}</div>
    </div>)}
    <div className="sc-first">{zh?'第一角法':'First angle'}<br/>{zh?'同一比例':'Same scale'}</div>
  </div>
}
