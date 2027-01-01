import {add,atAlong,axis,cross,dot,isCouple,length,mul,n,normal,pt,sub,unit} from '../../../model/lecture/chalk/rig-geo.js'
import {turn,unitM} from '../../../model/lecture/chalk/rig-teach.js'
import {Hardware,Print,Shaft,Twist} from './rig-hardware.js'
import {blue,compact,dimensions,extent,green,hot,ink,line,measure,mix,pack,paper,screen,subtle,xy,type Arrow,type Layout,type Mark} from './rig-layout.js'

function Arm({v}:{v:Layout}){
  const f=v.arm!
  const a=v.map(f.a),b=v.map(f.foot!),e=screen(f.line!)
  const [from,to]=extent(a,b,e,v)
  const footD=length(sub(v.origin,b))
  const right=footD>14&&length(sub(a,b))>13
  const corner=right?mul(unit(sub(a,b)),9):pt(),back=right?mul(unit(sub(v.origin,b)),9):pt()
  return <g data-chalk-id={f.id}>
    <path d={`M${xy(from)}L${xy(to)}`} stroke={f.solved?green:hot} strokeWidth="1.5" strokeDasharray="6 5" fill="none"/>
    {footD>0&&<path d={`M${xy(v.origin)}L${xy(b)}`} stroke={green} strokeWidth="2.65" fill="none" strokeLinecap="round"/>}
    {right&&<path d={`M${xy(add(b,back))}l${xy(corner)}l${xy(mul(back,-1))}`}
      stroke={green} strokeWidth="1.7" fill="none"/>}
    {right&&<circle cx={b.x} cy={b.y} r="2.6" fill={green}/>}
  </g>
}
function cableBearing(v:Layout){
  const c=v.r.channels.find(x=>x.p.kind==='cable')
  if(!c||c.b||!v.r.beams.some(b=>b.a===c.a||b.b===c.a))return
  const p=v.map(c.a),arm=sub(v.origin,p),e=screen(c.f)
  if(length(arm)<58)return
  const degrees=Math.atan2(cross(arm,e),dot(arm,e))*180/Math.PI
  if(Math.abs(degrees)<10||Math.abs(degrees)>115)return
  const start=Math.atan2(arm.y,arm.x)*180/Math.PI
  const arc=Array.from({length:28},(_,i)=>xy(add(p,mul(axis(start+degrees*i/27),21)))).join(' ')
  const mid=axis(start+degrees/2)
  return {arc,id:c.id,mark:add(p,mul(mid,35)),dir:mid,degrees:Math.abs(degrees)}
}
function Bearing({ar}:{ar:Arrow}){
  const a=ar.load
  if(ar.reverse||a.solved||typeof a.p.angle!=='number'||a.p.angle%90===0||!a.magnitude)return null
  const degrees=Math.atan2(a.force.y,a.force.x)*180/Math.PI
  const radius=Math.min(19,length(sub(ar.tip,ar.tail))*.47)
  if(radius<8||Math.abs(degrees)<7)return null
  const arc=Array.from({length:32},(_,k)=>xy(add(ar.anchor,mul(screen(axis(degrees*k/31)),radius)))).join(' ')
  return <g fill="none" stroke={hot} strokeWidth="1.2">
    <path d={`M${xy(ar.anchor)}h${radius+16}`} strokeDasharray="3 2" opacity=".9"/>
    <polyline points={arc}/>
  </g>
}
function projections(ar:Arrow){
  const middle=pt(ar.tip.x,ar.tail.y)
  return {h:atAlong(ar.tail,middle,.5),v:atAlong(middle,ar.tip,.5),middle}
}
function Applied({v,ar,zh}:{v:Layout;ar:Arrow;zh:boolean}){
  const a=ar.load,c=a.solved?green:hot
  const faint=!a.solved&&v.r.selected!==a&&v.stage>0&&v.stage!==3
  const show=v.applied===ar&&v.showComponents
  const {middle}=projections(ar)
  const d=sub(ar.tip,ar.tail)
  const label=(a.solved?(zh?'反力 ':'Reaction '):'')+a.id+' '+n(a.magnitude)+' '+v.r.u
  return <g data-chalk-id={a.id} aria-label={label} role="img" opacity={faint?.68:1}>
    {!show&&v.applied===ar&&<Bearing ar={ar}/>}
    {show&&<>
      <Shaft a={ar.tail} b={middle} color={blue} width={1.65} dash="4 2"/>
      <Shaft a={middle} b={ar.tip} color={blue} width={1.65} dash="4 2"/>
    </>}
    {length(d)>0&&<>
      <path d={`M${xy(ar.tail)} L${xy(ar.tip)}`} stroke={paper} strokeWidth="5.3" fill="none" opacity=".8"/>
      <Shaft a={ar.tail} b={ar.tip} color={c} width={a.solved?2.65:3.05} hollow={!!a.solved}/>
      <path d={`M${xy(ar.tail)} L${xy(ar.tip)}`} stroke="transparent" strokeWidth="16"/>
    </>}
  </g>
}
function labels(v:Layout,zh:boolean):Mark[]{
  const marks:Mark[]=[],{r}=v,cable=cableBearing(v)
  if(cable)marks.push({id:cable.id,xy:cable.mark,value:n(cable.degrees,4)+'°',dir:cable.dir,color:subtle,size:v.narrow?12:14})
  if(v.showArm){
    const a=v.arm!,b=v.map(a.foot!)
    const mid=atAlong(b,v.origin,.5),u=screen(a.line!),sign=u.y<0?1:-1
    marks.push({id:a.id,xy:mid,value:(a.solved?'dₜ = ':'d = ')+n(a.offset!,4)+' '+r.l,dir:mul(u,sign),color:green,weight:660,space:5})
  }
  for(const a of r.loads){
    if(a.start){
      const h=v.map(atAlong(a.start,a.b!,.5)),vec=screen(axis(Number(a.p.angle??-90)))
      const u=mul(vec,-1)
      marks.push({id:a.id,xy:add(h,mul(u,v.narrow?38:51)),dir:u,value:(a.w0===a.w1?n(a.w0!):n(a.w0!)+' → '+n(a.w1!))+' '+r.u+'/'+r.l,color:hot})
    }else if(isCouple(a.p)){
      const m=n(a.couple)+' '+unitM(r)
      marks.push({id:a.id,xy:v.map(a.a),value:compact(a.id)+' '+m,dir:pt(0,-1),color:hot,space:31})
    }else if(a.p.kind==='weight'&&v.stage===0){
      marks.push({id:a.id,xy:v.map(a.a),value:compact(a.id)+' '+a.p.mass+' kg',dir:pt(0,-1),color:hot,space:19})
    }
  }
  for(const ar of v.arrows){
    const a=ar.load
    if(a.solved&&!a.magnitude)continue
    if(a.solved&&v.narrow&&a.p.kind==='pin'&&r.result?.channel.p.kind==='cable')continue
    const dir=length(sub(ar.handle,ar.anchor))>0?unit(sub(ar.handle,ar.anchor)):pt(0,-1)
    const angle=typeof a.p.angle==='number'&&a.p.angle%90!==0&&!a.solved?' · '+n(a.p.angle,4)+'°':''
    const id=compact(a.solved&&a.p.kind!=='cable'&&a.p.kind!=='force'&&a.p.kind!=='load'?a.a.id:a.id)
    const name=a.solved&&(a.p.kind==='pin'||a.p.kind==='fixed')?id+(a.force.x?'ₓ':'ᵧ'):id
    const value=(a.p.kind==='roller'?'R('+name+')':name)+' · '+n(a.magnitude,4)+' '+r.u+angle
    const nearRight=!a.solved&&v.arrows.some(o=>o.load.solved&&o.handle.x>ar.handle.x&&o.handle.x-ar.handle.x<68&&Math.abs(o.handle.y-ar.handle.y)<21)
    const axis=nearRight?pt(-1,-.4):ar.handle.y>v.H-50&&dir.y>.6?pt(ar.handle.x>v.W/2?-1:1,0):dir
    marks.push({id:a.id,xy:ar.handle,dir:axis,value,color:a.solved?green:hot,weight:620,space:5})
    if(v.showComponents&&v.applied===ar){
      const {h,v:middle}=projections(ar)
      const wide=!r.beams.length||!v.narrow&&length(sub(ar.tip,ar.tail))>=62
      if(Math.abs(ar.tip.x-ar.tail.x)>8)marks.push({id:a.id,xy:h,dir:pt(0,ar.tip.y>h.y?-1:1),
        value:'Fₓ'+(wide?' '+n(a.force.x,3)+' '+r.u:''),color:blue,space:2})
      if(Math.abs(ar.tip.y-ar.tail.y)>8)marks.push({id:a.id,xy:middle,dir:pt(ar.tip.x>ar.tail.x?1:-1,0),
        value:'Fᵧ'+(wide?' '+n(a.force.y,3)+' '+r.u:''),color:blue,space:2})
    }
  }
  for(const x of r.channels){
    if(x.b||x.p.kind==='force'||x.p.kind==='load'||x.p.kind==='cable'){
      if(x.p.kind==='cable'&&x.p.angle!==undefined){
        if(v.stage===3&&r.solution.answers.length)continue
        const end=add(v.map(x.a),mul(screen(x.f),v.space))
        marks.push({id:x.id,xy:end,dir:screen(x.f),value:compact(x.id)+(cable?' ?':' · '+n(Number(x.p.angle))+'°'),color:green,space:6})
        continue
      }
      if(v.stage===3&&r.solution.answers.length)continue
      const a=v.map(x.a)
      marks.push({id:x.id,xy:x.b?atAlong(a,v.map(x.b),.52):a,dir:x.b?normal(unit(sub(v.map(x.b),a))):screen(x.f),value:compact(x.id)+' ?',color:green,space:15})
    }
    if(x.mode==='couple'&&v.stage===3){
      const c=r.solution.answers.find(y=>y.channel===x)
      if(c&&c.value)marks.push({id:x.id,xy:v.map(x.a),value:n(c.value)+' '+unitM(r),dir:pt(0,-1),color:green,space:33})
    }
  }
  for(const a of r.loads){
    if(!a.b||a.start)continue
    const start=v.map(a.a),end=v.map(a.b),d=sub(end,start)
    const vec=unit(normal(d))
    const k=a.p.kind==='spring'?('k = '+a.p.k+' '+r.u+'/'+r.l):''
    if(k)marks.push({id:a.id,xy:atAlong(start,end,.48),value:k,dir:mul(vec,vec.y>0?-1:1),color:ink,space:12})
    const value=a.p.kind==='spring'?`L₀ = ${a.p.rest} ${r.l}`:(zh?'拉索 ':'Cable ')+a.id
    marks.push({id:a.id,xy:atAlong(start,end,.55),value,dir:mul(vec,vec.y<=0?-1:1),color:subtle,space:11})
    if(a.p.kind==='spring'){
      const measured='L = '+n(a.span!,4)+' '+r.l
      marks.push({id:a.id,xy:atAlong(start,end,.7),value:measured,dir:mul(vec,vec.y<=0?-1:1),color:blue,space:26})
    }
  }
  const places=new Set<string>()
  for(const a of r.nodes){
    const p=v.map(a),key=n(p.x,4)+' '+n(p.y,4)
    if(places.has(key))continue
    places.add(key)
    const active=a.id===r.origin.id
    const coords=r.beams.length===0&&r.nodes.length>=2&&!r.parts.some(p=>p.kind==='spring')
    const value=compact(a.id)+(coords?' ('+n(a.x,4)+', '+n(a.y,4)+') '+r.l:'')
    const dir=p.x<v.W*.33?pt(-1,-.01):p.x>v.W*.67?pt(1,-.01):pt(-.5,1)
    marks.push({id:a.id,xy:p,dir,value,color:active?blue:ink,space:active?13:11,weight:640})
  }
  return marks
}
function Measures({v,uid}:{v:Layout;uid:string}){
  const ds=dimensions(v),boxes=ds.map(d=>{
    const shift=mul(d.side,d.offset)
    const a=add(d.p,shift),b=add(d.q,shift),p=atAlong(a,b,.5)
    return {...p,rx:measure(d.label,v.narrow?12:13)/2+5,ry:10}
  })
  return {boxes,markup:<g clipPath={'url(#'+uid+'clip)'}>
    {ds.map((d,i)=>{
      const shift=mul(d.side,d.offset)
      const a=add(d.p,shift),b=add(d.q,shift)
      const start=mul(d.side,Math.sign(d.offset)*13)
      const tick=mul(d.side,4.6),p=boxes[i]!
      const ok=length(sub(a,b))>p.rx*2+5
      return <g key={d.id+i} data-chalk-id={d.id}>
        <path d={`M${xy(add(d.p,start))}L${xy(a)}M${xy(add(d.q,start))}L${xy(b)}`} stroke={line} strokeDasharray="2 3"/>
        <path d={`M${xy(a)}L${xy(b)}M${xy(sub(a,tick))}L${xy(add(a,tick))}M${xy(sub(b,tick))}L${xy(add(b,tick))}`}
          stroke={subtle} strokeWidth="1.1"/>
        <text x={p.x} y={p.y+(ok?0:12)} dy=".34em" fontSize={v.narrow?12:13} fill={subtle}
          textAnchor="middle" paintOrder="stroke" stroke={paper} strokeWidth="6">{d.label}</text>
      </g>
    })}
  </g>}
}
export function Drawing({v,zh,uid}:{v:Layout;zh:boolean;uid:string}){
  const {r}=v,d=Measures({v,uid}),cable=cableBearing(v)
  const labelsPlaced=pack(labels(v,zh),v,d.boxes)
  return <>
    <Print uid={uid}/><defs><clipPath id={uid+'clip'}><rect width={v.W} height={v.H}/></clipPath></defs>
    {d.markup}
    {r.beams.length===0&&r.nodes.length>1&&!r.loads.some(a=>a.b)&&r.selected&&
      <path d={`M${xy(v.origin)}L${xy(v.map(r.selected.a))}`} stroke={subtle} strokeDasharray="4 4" fill="none"/>}
    <Hardware v={v} uid={uid} zh={zh}/>
    {v.showArm&&<Arm v={v}/>}
    {cable&&<polyline fill="none" stroke={subtle} strokeWidth="1.3" data-chalk-id={cable.id} points={cable.arc}/>}
    {r.channels.filter(c=>c.mode==='axial'&&['force','load'].includes(c.p.kind)&&v.stage<3).map(c=>{
      const p=v.map(c.a)
      return <Shaft key={c.id} a={p} b={add(p,mul(screen(c.f),27))} width={1.4} dash="3 3" color={green} hollow/>
    })}
    {r.loads.filter(a=>isCouple(a.p)).map(a=><g key={a.id} role="img" data-chalk-id={a.id}
      aria-label={a.id+' '+turn(a.couple,zh)+' '+n(a.couple)+' '+unitM(r)}>
      <Twist at={v.map(a.a)} m={a.couple} r={24} color={hot}/>
    </g>)}
    {v.showMoment&&!isCouple(r.selected!.p)&&<g data-chalk-id={r.selected!.id} role="img"
      aria-label={r.origin.id+' '+turn(v.turnMoment,zh)}>
      <Twist at={v.origin} m={v.turnMoment} r={v.narrow?21:25} color={blue}/>
    </g>}
    {v.stage===3&&r.solution.answers.filter(x=>x.channel.c).map(x=>
      <Twist key={x.channel.id} m={x.value} at={v.map(x.channel.a)} r={25} color={green}/>)}
    {v.arrows.map((ar,i)=><Applied key={i} ar={ar} v={v} zh={zh}/>)}
    {labelsPlaced.map(({xy:p,at,size,weight,color,value,leader,id},i)=><g key={i} data-chalk-id={id}>
      {leader&&<line x1={p.x} y1={p.y} x2={leader.x} y2={leader.y} stroke={mix(color,paper,64)} strokeWidth="1.1" strokeDasharray="2 2"/>}
      <text x={at.x} y={at.y} dy=".34em" textAnchor="middle" fill={color} fontSize={size}
        stroke={paper} strokeWidth="3.8" strokeLinejoin="round" paintOrder="stroke" fontWeight={weight??510}>{value}</text>
    </g>)}
  </>
}
