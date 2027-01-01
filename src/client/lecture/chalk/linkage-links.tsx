import {useMemo} from 'react'
import {add,dot,mul,norm,perp,sub,unit,deg,pretty,type Crank,type Node,type Slider,type Vec} from '../../../model/lecture/chalk/linkage-machine.js'
import {labelOf} from '../../../model/lecture/chalk/linkage-solve.js'
import {pair} from '../../../model/lecture/chalk/linkage-teach.js'
import {blue,dir,fill,green,halo,hot,ink,p2,Prints,ruby,Scrub,short,soft,text,Tip,Touch,type Drawing} from './linkage-tools.js'

interface Film{
  w:number;h:number;k:number;at:(p:Vec)=>Vec;world:(p:Vec)=>Vec
}
// Bound the guide by input geometry, independent of the solved slider stroke.
// Keeping the same scale before and after a prediction prevents the rail or
// keyboard bounds from disclosing the answer.
function railBounds(n:Slider,route:Drawing['route']){
  const a=n.a
  const project=(p:Vec)=>dot(sub(p,n.rail),n.u)
  const positions=a.kind==='crank'?[project(a.p)-a.r,project(a.p)+a.r]:
    route.samples.flatMap(s=>{const p=s.states.get(a.id)?.p;return p?[project(p)]:[]})
  if(!positions.length)positions.push(0)
  return [Math.min(...positions)+Math.min(0,n.r*n.branch),Math.max(...positions)+Math.max(0,n.r*n.branch)] as const
}
function camera({m,route,narrow}:Drawing):Film{
  const w=narrow?352:624,h=narrow?244:284
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  function include(p:Vec,r=0){
    x0=Math.min(x0,p.x-r);x1=Math.max(x1,p.x+r)
    y0=Math.min(y0,p.y-r);y1=Math.max(y1,p.y+r)
  }
  for(const n of m.ordered){
    if(n.kind==='pivot')include(n.p)
    if(n.kind==='crank')include(n.p,n.r)
    if(n.kind==='slider'){
      include(n.rail)
      for(const t of railBounds(n,route))include(add(n.rail,mul(n.u,t)))
    }
    if(n.kind==='joint'&&n.b.kind==='pivot')include(n.b.p)
  }
  for(const p of route.samples){
    for(const n of m.links){
      const q=p.states.get(n.id)
      if(q)include(q.p)
      if(!q&&n.kind==='slider'){
        const a=p.states.get(n.a.id)
        if(a)include(a.p,n.r)
      }
      if(!q&&n.kind==='joint'){
        const a=p.states.get(n.a.id),b=p.states.get(n.b.id)
        if(a)include(a.p,n.ra)
        if(b)include(b.p,n.rb)
      }
    }
  }
  if(x1<x0||y1<y0){include({x:0,y:0},1)}
  const k=Math.min((w-74)/Math.max(1e-9,x1-x0),(h-78)/Math.max(1e-9,y1-y0))
  const ox=w/2-k*(x0+x1)/2,oy=h/2+k*(y0+y1)/2
  return {w,h,k,at:p=>({x:ox+p.x*k,y:oy-p.y*k}),world:p=>({x:(p.x-ox)/k,y:(oy-p.y)/k})}
}
function Rail({cfg,f,n,guessable}:{cfg:Drawing;f:Film;n:Slider;guessable:boolean}){
  const {uid,zh,route,guess,predict,hidden}=cfg,t=pair(zh),origin=f.at(n.rail)
  const [lo,hi]=railBounds(n,route)
  const min=lo-19/f.k,max=hi+19/f.k
  const start=min*f.k,end=max*f.k,angle=-Math.atan2(n.u.y,n.u.x)/deg
  const report=(v:number)=>predict?.(+Math.max(min,Math.min(max,v)).toPrecision(5))
  const tip=guessable&&guess!==undefined&&guess>=min&&guess<=max
  return <g>
    <g transform={`translate(${p2(origin)}) rotate(${angle})`}>
      <path d={`M${start} -14H${end}M${start} 14H${end}`} stroke={soft} strokeWidth={1.6}/>
      <path d={`M${start} 0H${end}`} stroke={soft} strokeWidth={1.2} opacity=".65" strokeDasharray="10 4 2 4"/>
      <rect x={start} y={14} width={end-start} height="7" fill={`url(#${uid}-hatch)`}/>
      <Tip a={{x:end-13,y:0}} b={{x:end+2,y:0}} c={soft} width={1.4}/>
      {tip&&<g transform={`translate(${guess*f.k} 0)`}>
        <rect x="-16" y="-13" width="32" height="26" rx="4" stroke={hot} fill="none" strokeDasharray="4 2" strokeWidth={2}/>
        <path d="M0-28V25" stroke={hot} strokeWidth={1.8}/>
      </g>}
    </g>
    {guessable&&hidden&&predict&&<Touch id={n.id} active tap name={t('沿轨道放置预测位置','Place a prediction on the rail')}
      value={guess??(min+max)/2} min={min} max={max} step={report} increment={(max-min)/100}
      at={v=>report(dot(sub(f.world(v),n.rail),n.u))}>
      <path d={dir(f.at(add(n.rail,mul(n.u,min))),f.at(add(n.rail,mul(n.u,max))))} stroke="transparent" strokeWidth="43"/>
    </Touch>}
  </g>
}
function Cradle({c,uid}:{c:Vec;uid:string}){
  return <g transform={`translate(${p2(c)})`}>
    <path d="M-14 17L-6 -2Q0 -10 6 -2L14 17Z" fill={fill(uid,'steel')} stroke={ink} strokeWidth="1.6"/>
    <path d="M-21 17H21" stroke={soft} strokeWidth="1.7"/>
    <rect x="-20" y="17" width="40" height="7" fill={`url(#${uid}-hatch)`}/>
  </g>
}
function Bone({cfg,n,a,b,c}:{cfg:Drawing;n:Node;a:Vec;b:Vec;c:'blue'|'green'|'gold'}){
  const d=sub(b,a),l=norm(d),highlight=cfg.active===n.id
  return <g data-chalk-id={n.id} aria-label={labelOf(n)} onClick={()=>cfg.select(n.id)} style={{cursor:'pointer'}}>
    {highlight&&<path d={dir(a,b)} stroke={blue} opacity=".2" strokeWidth="22" strokeLinecap="round"/>}
    <g transform={`translate(${p2(a)}) rotate(${Math.atan2(d.y,d.x)/deg})`}>
      <rect x={-6} y={-6} width={12+l} height={12} rx="6" stroke={ink} strokeWidth={1.8} fill={fill(cfg.uid,c)}/>
      {l>25&&<>
        <path d={`M9 -2.6H${l-9}`} stroke="#fffae9" strokeWidth="2.1" strokeOpacity=".8"/>
        <path d={`M10 2H${l-10}`} stroke={ink} strokeOpacity=".45" strokeWidth="1.45"/>
      </>}
      <circle r={9} fill={fill(cfg.uid,c)} stroke={ink} strokeWidth={1.8}/>
      <circle cx={l} r={9} fill={fill(cfg.uid,c)} stroke={ink} strokeWidth={1.8}/>
    </g>
  </g>
}
function Pin({c,n,focused}:{c:Vec;n?:Node|undefined;focused?:boolean}){
  return <g transform={`translate(${p2(c)})`}>
    {focused&&<circle r={14} fill="none" stroke={blue} strokeDasharray="2.6 3.2" strokeWidth={1.7}/>}
    <circle r={7} fill={n?.kind==='point'?ruby:'#fff8e2'} stroke={ink} strokeWidth={1.9}/>
    <circle r={2.6} fill={n?.kind==='point'?'white':ink}/>
  </g>
}
function Trail({cfg,f}:{cfg:Drawing;f:Film}){
  const {route,p}=cfg
  if(cfg.hidden||!cfg.m.end||cfg.m.output.kind==='gear')return null
  let done='',all='',from=false
  for(const trail of route.samples){
    if(!trail.output){from=false;continue}
    const pos=f.at(trail.output.p)
    if(route.fast){all+=`M${p2(pos)}h.1`;continue}
    const op=(from?'L':'M')+p2(pos)
    all+=op
    if(trail.fraction<=p.fraction)done+=op
    from=true
  }
  return <g fill="none" strokeLinecap="round">
    <path d={all} stroke={green} strokeWidth={2.4} opacity=".75" strokeDasharray="4 4"/>
    <path d={done} stroke={green} strokeWidth={2.9}/>
  </g>
}

/** Draw the missing length to one side of the pin. A rail and its crank
 * may project to exactly the same line at the inaccessible test angle. */
function Missing({cfg,f,a,q,r}:{cfg:Drawing;f:Film;a:Vec;q:Vec;r:number}){
  const size=norm(sub(q,a)),u=unit(sub(q,a)),t=perp(u)
  const missing=(size-r)/f.k
  if(!(missing>0))return null
  const label=(cfg.zh?'差 ':'Gap ')+pretty(missing,4)+' '+cfg.m.length
  const side=[1,-1].map(sign=>{
    const d=mul(t,sign*(Math.min(76,r)+37))
    const c=add(a,d),end=add(q,d),mid=add(c,mul(u,(r+size)/2))
    const tag=add(mid,mul(t,sign*(18+Math.abs(t.x)*24)))
    return {c,end,mid,tag}
  }).find(({c,end,tag})=>[c,end].every(x=>x.x>=6&&x.x<f.w-6&&x.y>=6&&x.y<=f.h-6)&&
    tag.x>label.length*4.4&&tag.x<f.w-label.length*4.4&&tag.y>=10&&tag.y<=f.h-10)
  if(!side)return null
  const {c,end,tag}=side,reach=add(c,mul(u,r))
  return <g fill="none">
    <path d={dir(a,c)+dir(q,end)} stroke={soft} strokeDasharray="3 3"/>
    <path d={dir(c,reach)} stroke={soft} strokeWidth="2.3"/>
    <path d={dir(reach,end)} stroke={hot} strokeWidth="2.8"/>
    {[c,reach,end].map((z,i)=><path key={i} d={dir(add(z,mul(t,-6)),add(z,mul(t,6)))} stroke={i?hot:soft} strokeWidth={1.8}/>)}
    <text x={tag.x} y={tag.y+5} textAnchor="middle" fill={hot} fontSize={15} style={halo}>{label}</text>
  </g>
}
function Arm({n,cfg,f}:{n:Exclude<Node,{kind:'pivot'|'gear'}>;cfg:Drawing;f:Film}){
  const {p,uid,hidden,m}=cfg,s=p.states.get(n.id)
  if(hidden&&n===m.output&&n.kind!=='crank')return null
  if(n.kind==='crank'){
    const a=f.at(n.p)
    return <>
      <circle cx={a.x} cy={a.y} r={f.k*n.r} stroke={blue} opacity=".64" strokeDasharray="4 4" fill="none" strokeWidth={1.4}/>
      <Cradle c={a} uid={uid}/>
      {s&&<Bone cfg={cfg} n={n} a={a} b={f.at(s.p)} c="blue"/>}
    </>
  }
  const first=p.states.get(n.a.id)
  if(!first)return null
  const a=f.at(first.p)
  if(n.kind==='slider'){
    if(!s){
      const q=f.at(add(n.rail,mul(n.u,dot(sub(first.p,n.rail),n.u))))
      return <>
        <circle cx={a.x} cy={a.y} r={n.r*f.k} fill="none" stroke={hot} strokeWidth={1.6} strokeDasharray="4 4"/>
        <path d={dir(a,q)} stroke={hot} strokeWidth={1.9} strokeDasharray="6 3"/>
        <circle cx={q.x} cy={q.y} r={4} fill={hot}/>
        <Missing cfg={cfg} f={f} a={a} q={q} r={n.r*f.k}/>
      </>
    }
    const b=f.at(s.p)
    return <>
      <g transform={`translate(${p2(b)}) rotate(${-Math.atan2(n.u.y,n.u.x)/deg})`}>
        <rect x="-16" y="-12" width="32" height="24" rx="4" fill={fill(uid,'green')} stroke={ink} strokeWidth={1.85}/>
        <path d="M-13 -8H13M-13 8H13" stroke={ink} strokeWidth={1.35}/>
      </g>
      <Bone cfg={cfg} n={n} a={a} b={b} c="gold"/>
      {s.dead&&<path d={dir(a,b)} stroke={ruby} strokeDasharray="7 3" strokeWidth="2.4"/>}
    </>
  }
  const second=p.states.get(n.b.id)
  if(!second)return null
  const b=f.at(second.p)
  if(n.kind==='point'){
    if(!s||!n.offset)return null
    const foot=f.at(add(first.p,mul(sub(second.p,first.p),n.fraction)))
    return <path d={dir(f.at(s.p),foot)} stroke={hot} strokeWidth={2} strokeDasharray="4 3"/>
  }
  const circles=!s||cfg.active===n.id||s.singular
  return <>
    {circles&&<g fill="none" strokeDasharray="5 4" strokeWidth={1.65} opacity=".75">
      <circle cx={a.x} cy={a.y} r={n.ra*f.k} stroke={hot}/>
      <circle cx={b.x} cy={b.y} r={n.rb*f.k} stroke={green}/>
    </g>}
    {s&&<>
      <Bone cfg={cfg} n={n} a={a} b={f.at(s.p)} c="gold"/>
      <Bone cfg={cfg} n={n} a={b} b={f.at(s.p)} c="green"/>
    </>}
  </>
}

interface Named{n:Node;c:Vec;name:string}
function Labels({points,f}:{points:Named[];f:Film}){
  const placed:Vec[]=[]
  return <g pointerEvents="none" fontSize={15} fontWeight={650} textAnchor="middle">
    {points.map(({n,c,name},i)=>{
      const radius=n.kind==='slider'?31:23
      let best=-Infinity,x=0,y=0
      for(let j=0;j<12;j++){
        const k=-Math.PI/2+j*Math.PI/6,v=add(c,{x:Math.cos(k)*radius,y:Math.sin(k)*radius})
        if(v.x<13||v.x>f.w-13||v.y<11||v.y>f.h-11)continue
        let score=-j/10
        if(n.kind==='slider')score+=Math.abs(Math.sin(k+Math.atan2(n.u.y,n.u.x)))*9
        for(const a of points)score-=Math.max(0,22-norm(sub(v,a.c)))*2
        for(const a of placed)score-=Math.max(0,28-norm(sub(v,a)))*4
        if(score>best){best=score;x=v.x;y=v.y}
      }
      if(best< -30)return null
      placed.push({x,y})
      return <text key={i} x={x} y={y+5} fill={text} style={halo}>{short(name,3)}</text>
    })}
  </g>
}
function movable(cfg:Drawing,f:Film,n:Slider,v:Vec){
  const {m,route,edit}=cfg
  const s=dot(sub(f.world(v),n.rail),n.u)
  const options=route.samples.flatMap(x=>{
    const t=x.states.get(n.id)?.travel
    if(t===undefined)return []
    const tick=Math.round(x.fraction*m.end)
    return [{tick,dist:Math.abs(t-s)*f.k,shift:Math.abs(tick-m.at)}]
  })
  const sorted=options.sort((a,b)=>Math.abs(a.dist-b.dist)<1.25?a.shift-b.shift:a.dist-b.dist)
  if(sorted[0])edit?.({at:sorted[0].tick})
}
function Handle({cfg,f,n,c}: {cfg:Drawing;f:Film;n:Node;c:Vec}){
  const {m,edit,hidden,active,zh}=cfg
  const pin=<><circle cx={c.x} cy={c.y} r={15} fill="transparent"/><Pin c={c} n={n} focused={active===n.id}/></>
  if(n.kind==='crank')return <Scrub cfg={cfg} id={n.id} c={f.at(n.p)} gain={n.gain} phase={n.phase}>{pin}</Scrub>
  return <Touch id={n.id} name={n.kind==='slider'?pair(zh)('拖动滑块 ','Slide ')+n.id:labelOf(n)}
    active={!!edit&&!hidden&&n.kind==='slider'&&m.end>0} value={m.at} min={0} max={m.end}
    step={at=>edit?.({at})} select={()=>cfg.select(n.id)} at={v=>{if(n.kind==='slider')movable(cfg,f,n,v)}}>
    {pin}
  </Touch>
}
function speed(cfg:Drawing,f:Film){
  const {m,p,hidden}=cfg
  if(hidden||m.output.kind==='gear'||!p.output?.v||!m.rpm||!m.end)return null
  const v=p.output.v
  if(norm(v)<1e-9)return null
  const c=f.at(p.output.p),u=unit(mul({x:v.x,y:-v.y},Math.sign(m.rpm)))
  const q=mul(perp(u),u.x>=0?-23:23)
  const peak=Math.max(norm(v),...cfg.route.samples.map(x=>x.output?.v?norm(x.output.v):0))
  const size=36*norm(v)/peak
  if(size<5)return null
  const a=add(c,q),b=add(a,mul(u,size))
  if(b.x<5||b.x>f.w-5||b.y<6||b.y>f.h-6)return null
  return <Tip a={a} b={b} c={green} width={2.5}/>
}
function arcs(f:Film,root:Crank,angle:number){
  const c=f.at(root.p),r=f.k*root.r
  if(r<30)return null
  const u=Math.atan2(Math.sin(angle),Math.cos(angle)),x=Math.cos(u)*r*.52,y=-Math.sin(u)*r*.52
  return <g transform={`translate(${p2(c)})`}>
    <line x2={r*.9} stroke={soft} strokeDasharray="4 4" strokeWidth={1.4}/>
    <path d={`M${r*.52} 0A${r*.52} ${r*.52} 0 0 ${u<0?1:0} ${x} ${y}`} stroke={blue} strokeWidth={2.3} fill="none"/>
  </g>
}

export function LinkStage(cfg:Drawing){
  const {m,p,zh,narrow,uid,hidden}=cfg,t=pair(zh)
  const f=useMemo(()=>camera(cfg),[m,narrow,cfg.route])
  const points:Named[]=[],anchors:Named[]=[]
  const visible=new Set<string>()
  for(const n of m.ordered){
    const s=p.states.get(n.id)
    if(n.kind==='gear'||!s)continue
    if(hidden&&n===m.output&&n.kind!=='crank')continue
    if(hidden&&(n.kind==='joint'||n.kind==='slider'||n.kind==='point')&&
      n.a.kind!=='gear'&&!visible.has(n.a.id))continue
    if(hidden&&(n.kind==='joint'||n.kind==='point')&&n.b.kind!=='gear'&&!visible.has(n.b.id))continue
    visible.add(n.id)
    if(n.kind==='crank'&&n.base?.kind!=='pivot'&&!anchors.some(v=>norm(sub(v.c,f.at(n.p)))<3))
      anchors.push({n:n.base??n,c:f.at(n.p),name:n.base?.id??'O'})
    points.push({n,c:f.at(s.p),name:labelOf(n)})
  }
  const summary=m.links.map(n=>n.id).join(' → ')
  return <svg className="lk-panel" viewBox={`0 0 ${f.w} ${f.h}`} aria-label={t('机构运动 ','Linkage ')+summary} role="group">
    {!m.gears.length&&<Prints uid={uid}/>}
    {m.links.map(n=>n.kind==='slider'&&(!hidden||visible.has(n.a.id)||n.a.kind==='gear')&&<Rail key={n.id} cfg={cfg} f={f} n={n} guessable={n===m.output&&m.quantity==='position'}/>)}
    {points.map(({n,c})=>n.kind==='pivot'&&<Cradle key={n.id} c={c} uid={uid}/>)}
    <Trail cfg={cfg} f={f}/>
    {m.links.map(n=>(!hidden||visible.has(n.id))&&<Arm key={n.id} cfg={cfg} n={n} f={f}/>)}
    {m.source.kind==='crank'&&arcs(f,m.source,p.states.get(m.source.id)!.angle!)}
    {anchors.map(({n,c})=><Pin key={n.id} c={c}/>)}
    {points.map(({n,c})=><Handle key={n.id} cfg={cfg} n={n} c={c} f={f}/>)}
    {speed(cfg,f)}
    <Labels points={[...anchors,...points]} f={f}/>
  </svg>
}
