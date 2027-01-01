import type { ChalkViewProps } from '../../../model/lecture/chalk/types.js'
import { traceView,type Path } from '../../../model/lecture/chalk/sightline-path.js'
import { fmt,rad,type XY } from '../../../model/lecture/chalk/motion-calc.js'
import { Grip,Arrow,blue,hot,green,ink,muted,rule,paper } from './motion-ink.js'
import { Numeric } from './controls.js'

function Coin({x,y,out=false}:{x:number;y:number;out?:boolean}) {
  if(out)return <ellipse cx={x} cy={y} rx={16} ry={5.5} fill={paper} stroke={green} strokeWidth={2} strokeDasharray="4 2"/>
  return <g transform={'translate('+x+' '+y+')'} stroke="#483e58" strokeWidth={1.35}>
    <path d="M-16 0 v3 a16 6 0 0 0 32 0 V0" fill="#e09641"/>
    {[-13,-10,-7,-4,-1,2,5,8,11,14].map(a=><path key={a} d={'M'+a+' '+(6*Math.sqrt(1-a*a/256))+' v2.5'} strokeWidth={.8}/>)}
    <ellipse rx={16} ry={6} fill="#ffcf69"/>
    <ellipse rx={12} ry={4} strokeWidth={.8} fill="none"/>
    <path d="M-9 -1 Q-5 -4 4 -3 M8 2 l2 -1" fill="none" stroke="#fff6de" strokeLinecap="round"/>
    <path d="M-4 1 0 -2 4 1 0 2Z" fill="#bc722d" strokeWidth={.6}/>
  </g>
}
function Eye({pt,angle,active}:{pt:XY;angle:number;active:boolean}){
  return <g transform={'translate('+pt.x+' '+pt.y+') rotate('+angle+')'}>
    <circle r={19} fill={paper} stroke={active?blue:rule} strokeWidth={active?1.6:1}/>
    <path d="M-13 0 Q0 -13 13 0 Q0 14 -13 0Z" fill={paper} stroke={ink} strokeWidth={1.6}/>
    <circle cy={1} r={5.4} fill={blue}/><circle cy={2} r={3.2} fill={ink}/>
    <circle cx={1.5} cy={.5} r={1.4} fill={paper}/>
    <path d="M-10 -6 Q0 -14 10 -6" stroke={muted} fill="none" strokeLinecap="round"/>
  </g>
}
function Ray({a,b}:{a:XY;b:XY}){
  return <g>
    <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={hot} strokeWidth={2.3} strokeLinecap="round"/>
    {Math.hypot(b.x-a.x,b.y-a.y)>20&&<Arrow a={a} b={{x:.41*a.x+.59*b.x,y:.41*a.y+.59*b.y}} c={hot} weight={2.55}/>}
  </g>
}
const txt=(n:number,u:string)=>fmt(n)+' '+u
const clamp=(v:number,l:number,h:number)=>Math.min(h,Math.max(l,v))
const cap=(p:Path)=>Math.min(89.5,p.limit-.01)
function Controls({p,t}:{p:ChalkViewProps;t:Path}){
  const {edit,zh}=p
  if(!edit)return null
  const label=zh?'观察角':'Viewing angle'
  const turn=(angle:number)=>edit({set:[{id:t.eye.id,angle,sample:false}]})
  const nEntry=(id:string,n:number)=><span>n <Numeric label={id+' · n'} value={n} change={n=>edit({set:[{id,n}]})}/></span>
  const row={display:'flex',flexWrap:'wrap',alignItems:'center',gap:8} as const
  const last=t.slabs.at(-1)!
  return <div style={{display:'grid',gap:7,fontSize:13}}>
    <div style={row}>
      <span>{label}</span>
      <input type="range" step="any" aria-label={label} min={0} max={cap(t)} style={{minWidth:72,width:90,flex:1}} value={t.angle} onChange={e=>turn(+e.currentTarget.value)}/>
      <Numeric label={label} unit="°" value={t.angle} change={turn}/>
    </div>
    <div style={row}>
      <button type="button" className="dt2-chalk-op" aria-pressed={!!t.eye.pair}
        onClick={()=>edit({set:[{id:t.eye.id,pair:!t.eye.pair}]})}>
        {t.eye.pair?(zh?'改看物体竖线上的截距':'Use the vertical intercept'):(zh?'再引一条相近的光线':'Use a neighboring ray')}
      </button>
    </div>
    <div style={row}>{zh?'观察侧':'Observer'}{nEntry(t.eye.id,t.observer)}</div>
    {t.slabs.slice().reverse().map(({part,n,depth})=><div style={row} key={part.id}>
      <span>{String(part.label??part.id)}</span>
      {nEntry(part.id,n)}
      <span>{zh?'厚':'depth'} <Numeric label={part.id+(zh?' 厚度':' depth')} unit={t.unit} value={depth} change={depth=>edit({set:[{id:part.id,depth}]})}/></span>
    </div>)}
    <div style={row}>
      {t.slabs.length<5&&<button type="button" className="dt2-chalk-op" onClick={()=>{
        const id=Array.from({length:7},(_,i)=>'L'+(i+1)).find(k=>!p.scene.parts.some(r=>r.id===k))!
        edit({add:[{kind:'slab',id,n:last.n,depth:last.depth}]})
      }}>{zh?'在上面叠一层相同介质':'Duplicate top layer'}</button>}
      {t.slabs.length>1&&<button type="button" className="dt2-chalk-op" onClick={()=>edit({drop:[last.part.id]})}>{zh?'取下最上层':'Remove top layer'}</button>}
    </div>
  </div>
}

export function View(p:ChalkViewProps) {
  const {scene,narrow,zh,hidden,guess,predict,edit}=p,t=traceView(scene)
  const stage=hidden?-1:scene.at??2,seen=stage===2
  const w=narrow?346:568,h=narrow?302:318,top=102,base=narrow?116:178
  const len=narrow?79:84
  const maxDepth=h-top-32,maxOffset=w-base-len-36
  const scale=(v:Path)=>Math.min(maxDepth/Math.max(v.depth,v.apparent),maxOffset/(v.x||1e-30),
    v.pair&&v.pair.intercept<0?36/-v.pair.intercept:Infinity)
  const z=hidden?maxDepth/t.depth:scale(t)
  const at=(x:number,y:number)=>({x:base+x*z,y:top+(t.depth-y)*z})
  const surface=at(t.x,t.depth),a=t.angle*rad
  const observer=(point:XY)=>({x:point.x+Math.sin(a)*len,y:point.y-Math.cos(a)*len})
  const view=observer(surface)
  const obj=at(0,0),ap=top+t.apparent*z
  const slope=hidden?0:surface.x
  const ax=base+(t.pair?.intercept??0)*z
  const other=t.pair?.second
  const title=zh?'视深与折射光路':'Apparent depth and refraction'
  const label=(pos:number,to:number,value:string,c:string,id:string,toward=base)=><g data-chalk-id={id} aria-label={value} fill={c}>
    <path d={'M9 '+(pos+5)+' H'+(base-39)+' L'+(toward-20)+' '+to} fill="none" stroke={c} strokeWidth={1} opacity={.65}/>
    <text x={10} y={pos} fontSize={narrow?13:14} fontWeight={550}>{value}</text>
  </g>
  const near=Math.abs(ap-obj.y)<33
  const msg=zh?'正对界面取近轴极限':'Near-normal limit'
  const viewLabel=(t.eye.sample?(zh?'举例 ':'Example '):'')+(zh?'与法线夹角 ':'From normal ')+fmt(t.angle)+'°'
  const turn=edit&&!hidden?(pos:XY)=>{
    // Invert the horizontal position of the eye on the same optical path.
    let lo=0,hi=cap(t)
    for(let i=0;i<17;i++){
      const angle=(lo+hi)/2
      try{
        const v=traceView({...scene,parts:scene.parts.map(k=>k.id===t.eye.id?{...k,angle}:k)})
        const x=base+scale(v)*v.x+Math.sin(angle*rad)*len
        if(x<pos.x)lo=angle;else hi=angle
      }catch{hi=angle}
    }
    edit({set:[{id:t.eye.id,angle:Math.floor(lo*10+.5)/10,sample:false}]})
  }:undefined
  const read=(v:number,tip:string)=>tip+' '+txt(v,t.unit)
  const setGuess=(e:React.PointerEvent<SVGRectElement>)=>{
    const inv=e.currentTarget.getScreenCTM()?.inverse()
    if(!inv||!predict)return
    const y=new DOMPoint(e.clientX,e.clientY).matrixTransform(inv).y
    predict(Number(Math.max(0,(y-top)/z).toPrecision(4)))
  }
  return <div style={{lineHeight:1.5}}>
    <svg viewBox={'0 0 '+w+' '+h} width="100%" role="img" aria-label={title} style={{display:'block',maxHeight:364}}>
      {t.slabs.map(({part,n,y,afterY,angle,x,afterX},i)=>{
        const start=at(x,y),finish=at(afterX,afterY),upper=finish.y
        const height=(i===0?h:start.y)-upper
        return <g key={part.id} data-chalk-id={part.id} aria-label={String(part.label??part.id)+' · n='+fmt(n)+(stage>=0?' · '+fmt(angle)+'°':'')}>
          <rect x={3} y={upper} width={w-6} height={height} fill={i%2?green:blue} opacity={i%2?.09:.095}/>
          <path d={'M3 '+upper+' H'+(w-3)} stroke={i===t.slabs.length-1?blue:muted} strokeWidth={1.65}/>
          {height>=25&&<text x={w-10} y={upper+19} textAnchor="end" fill={muted} fontSize={13} stroke={paper} strokeWidth={3} paintOrder="stroke">n = {fmt(n)}</text>}
          {stage>=0&&<Ray a={start} b={finish}/>}
        </g>
      })}
      <path d={'M'+base+' '+top+' V'+(h-7)} stroke={muted} opacity=".62" strokeDasharray="2 4"/>
      {!hidden&&<g>
        {other&&<g opacity={.75} data-chalk-id={t.eye.id} aria-label={(zh?'邻近光线 ':'Neighboring ray ')+fmt(other.angle)+'°'}>
          {other.slabs.map(r=><line key={r.part.id} x1={base+r.x*z} y1={top+(other.depth-r.y)*z}
            x2={base+r.afterX*z} y2={top+(other.depth-r.afterY)*z} stroke={hot} strokeWidth={1.5}/>)}
          {stage>=1&&<line x1={base+other.x*z} y1={top} x2={base+other.x*z+Math.sin(other.angle*rad)*len}
            y2={top-Math.cos(other.angle*rad)*len} stroke={hot} strokeWidth={1.5}/>}
          {seen&&<line x1={base+other.x*z} y1={top} x2={ax} y2={ap} stroke={green} strokeWidth={1.6} strokeDasharray="4 3"/>}
        </g>}
        <path d={'M'+slope+' '+(top-65)+' v116'} stroke={muted} strokeDasharray="5 4" strokeWidth={1.1}/>
        {stage>=1&&<Ray a={surface} b={view}/>}
        <circle cx={slope} cy={top} r={3.1} fill={ink}/>
        {stage>=1&&t.angle>0&&<path d={'M'+slope+' '+(top-29)+'a29 29 0 0 1 '+29*Math.sin(a)+' '+29*(1-Math.cos(a))} fill="none" stroke={blue} strokeWidth={1.5}/>}
        {seen&&<line x1={surface.x} y1={top} x2={ax} y2={ap} stroke={green} strokeDasharray="6 3.5" strokeWidth={2.2}/>}
        {seen&&<Coin x={ax} y={ap} out/>}
      </g>}
      <Coin x={base} y={obj.y}/>
      <text x={9} y={21} fill={ink} fontWeight={550} fontSize={13}>{zh?'观察侧':'Observer'} · n = {fmt(t.observer)}</text>
      <text x={9} y={44} fill={muted} fontSize={13}>{viewLabel}</text>
      {!hidden&&<text x={slope-8} y={top-12} fill={muted} textAnchor="end" fontSize={13} stroke={paper} strokeWidth={3} paintOrder="stroke">{zh?'法线':'Normal'}</text>}
      {label(clamp(obj.y+(seen&&near?(ap<=obj.y?16:-16):0),top+14,h-8),obj.y,read(t.depth,zh?'实深':'Real'),ink,t.slabs[0]!.part.id)}
      {seen&&label(clamp(ap+(near?(ap<=obj.y?-17:17):0),top-3,h-7),ap,read(t.apparent,zh?'视深':'Seen'),green,t.eye.id,ax)}
      {guess!==undefined&&guess>=0&&top+guess*z<h-3&&<g transform={'translate('+base+' '+(top+guess*z)+')'} fill={blue}>
        <path d="M19 -1 h38" stroke={blue} strokeDasharray="2 2" strokeWidth={1.8}/><path d="M8 0 l10 -6 v12Z"/><text x={60} y={5} fontSize={12} stroke={paper} strokeWidth={3} paintOrder="stroke">{zh?'我猜':'Guess'}</text>
      </g>}
      {!hidden&&<Grip id={t.eye.id} position={view} title={viewLabel} drag={turn}><Eye pt={view} angle={t.angle} active={!!edit}/></Grip>}
      {hidden&&predict&&<rect x={3} y={top} width={w-6} height={h-top} fill="transparent" style={{cursor:'crosshair',touchAction:'none'}}
        onPointerDown={e=>{e.currentTarget.setPointerCapture(e.pointerId);setGuess(e)}} onPointerMove={e=>{if(e.currentTarget.hasPointerCapture(e.pointerId))setGuess(e)}}/>}
    </svg>
    <div style={{fontSize:13,color:muted,display:'flex',flexWrap:'wrap',gap:'3px 14px',padding:'3px 0 6px'}}>
      {hidden&&predict&&<span>{zh?'点出你认为看到的深度。':'Mark the apparent depth.'}</span>}
      {edit&&<span>{zh?'左右拖动眼睛改变观察角。':'Drag the eye sideways.'}</span>}
      {!hidden&&<span>{!t.angle?msg:other?(zh?'两条出射光线分别与法线成 '+fmt(t.angle)+'°、'+fmt(other.angle)+'°。':'Emergent rays at '+fmt(t.angle)+'° and '+fmt(other.angle)+'° to the normal.'):zh?'斜看取这条视线与物体竖线的交点。':'Oblique view uses one line of sight at the object’s vertical.'}</span>}
      {t.unit==='D'&&<span>{zh?'实深记作 D。':'D is the true depth.'}</span>}
      {t.eye.approx&&<span>{zh?'折射率取近似值。':'Approximate indices.'}</span>}
    </div>
    {!hidden&&<Controls p={p} t={t}/>}
  </div>
}
