import type {Part} from '../../../model/lecture/chalk/types.js'
import {add,atAlong,axis,isLink,isSupport,length,mul,normal,sub,unit,type Beam,type XY} from '../../../model/lecture/chalk/rig-geo.js'
import {forceName} from '../../../model/lecture/chalk/rig-teach.js'
import {angleOf,blue,hot,ink,mix,paper,screen,subtle,translate,xy,type Layout} from './rig-layout.js'

export function Print({uid}:{uid:string}){
  return <defs>
    <pattern id={uid+'h'} width="5.5" height="5.5" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
      <path d="M0 0V6" stroke={subtle} strokeWidth="1.6"/>
    </pattern>
    <pattern id={uid+'d'} width="4" height="4" patternUnits="userSpaceOnUse">
      <circle cx="1.3" cy="1.1" r=".68" fill={ink} opacity=".46"/>
      <circle cx="3.3" cy="3.1" r=".55" fill={ink} opacity=".28"/>
    </pattern>
  </defs>
}
export function Shaft({a,b,color,width=2.5,dash,hollow=false}:{a:XY;b:XY;color:string;width?:number;dash?:string;hollow?:boolean}){
  const v=sub(b,a),l=length(v)
  if(l<.2)return null
  const e=unit(v),h=Math.min(l*.46,Math.max(6,width*3.6))
  const f=add(b,mul(e,-h)),side=mul(normal(e),h*.45)
  return <g fill="none" stroke={color} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round">
    <line x1={a.x} y1={a.y} x2={f.x} y2={f.y} strokeDasharray={dash}/>
    <path d={`M${xy(add(f,side))} L${xy(b)} L${xy(sub(f,side))}Z`} fill={hollow?paper:color} strokeWidth={hollow?1.5:1}/>
  </g>
}
export function Twist({at,r,m,color}:{at:XY;r:number;m:number;color:string}){
  if(!m)return null
  const end=m>0?-236:56
  const begin=end+Math.sign(m)*216
  const path=Array.from({length:48},(_,i)=>add(at,mul(axis(begin+(end-begin)*i/47),r)))
  return <g fill="none">
    <polyline points={path.slice(0,-3).map(xy).join(' ')} stroke={color} strokeLinecap="round" strokeWidth="2.05"/>
    <Shaft a={path.at(-6)!} b={path.at(-1)!} color={color} width={2.1}/>
  </g>
}
function Member({b,v,uid,zh}:{b:Beam;v:Layout;uid:string;zh:boolean}){
  const p=v.map(b.a),end=v.map(b.b)
  const dx=length(sub(end,p)),r=Math.min(v.narrow?7.1:8.6,dx*.22),active=v.focus.has(b.id)
  return <g transform={translate(p)+' rotate('+angleOf(sub(end,p))+')'} data-chalk-id={b.id}
    role="img" aria-label={forceName(b.p,zh)+' '+b.id+' '+b.a.id+'–'+b.b.id}>
    <rect x={-r} y={-r} width={dx+2*r} height={2*r} rx={r} fill={mix(blue,paper,26)} stroke={active?blue:ink} strokeWidth={active?2.6:1.7}/>
    <path d={`M${-r+1} 1.6H${dx+r-1}Q${dx+r-3} ${r-1} ${dx} ${r-1}H0Q${-r+2} ${r-1} ${-r+1} 1.6`}
      fill={'url(#'+uid+'d)'} opacity=".94"/>
    {dx>12&&<path d={`M3 ${-r+2.5}H${dx-3}`} fill="none" stroke={paper} opacity=".87" strokeWidth="1.8" strokeLinecap="round"/>}
    <line x1="0" y1={r-1.7} x2={dx} y2={r-1.7} stroke={blue} opacity=".65" strokeWidth="1.4"/>
    <path d={`M0 0H${dx}`} stroke="transparent" strokeWidth="22"/>
  </g>
}
function Ground({uid,y,rx}:{uid:string;y:number;rx:number}){
  return <g>
    <rect x={-rx} y={y} width={2*rx} height="7" fill={'url(#'+uid+'h)'}/>
    <path d={`M${-rx} ${y}h${rx*2}`} stroke={ink} strokeWidth="1.6" strokeLinecap="round"/>
  </g>
}
function Support({v,p,uid,zh}:{v:Layout;p:Part;uid:string;zh:boolean}){
  const fixed=p.kind==='fixed',roller=p.kind==='roller',a=v.r.point(p.at),o=v.map(a)
  const end=v.r.beams.find(b=>b.a.id===a.id||b.b.id===a.id)
  const theta=fixed?(end?angleOf(sub(v.map(end.b.id===a.id?end.a:end.b),o)):0)+90:roller?90-Number(p.angle??90):0
  const bad=v.stage===3&&v.r.solution.failed?.id===p.id
  return <g transform={translate(o)+' rotate('+theta+')'} data-chalk-id={p.id}
    role="img" aria-label={a.id+' '+forceName(p,zh)}>
    {fixed?<Ground uid={uid} y={0} rx={25}/>:<>
      <path d="M-5.7-3 Q0-8.7 5.7-3 L16 19 Q17 21 14 21 H-14 Q-17 21-16 19Z"
        fill={mix(blue,paper,20)} stroke={bad?hot:ink} strokeWidth="1.6"/>
      <path d="M-5 5L-11 18H11Z" fill={'url(#'+uid+'d)'}/>
      {roller&&[-9,0,9].map(k=><g key={k}>
        <circle r="3.85" cx={k} cy="25.5" stroke={ink} fill={paper} strokeWidth="1.4"/>
        <circle r="1.4" cx={k} cy="25.5" fill={blue}/>
      </g>)}
      <Ground uid={uid} y={roller?29.8:21.5} rx={21}/>
    </>}
  </g>
}
function Link({v,p,uid,zh}:{v:Layout;p:Part;uid:string;zh:boolean}){
  const a=v.map(v.r.point(p.from))
  if(p.kind==='cable'&&!p.to){
    const end=add(a,mul(screen(axis(Number(p.angle))),v.space))
    return <g data-chalk-id={p.id} role="img" aria-label={p.id+' '+p.angle+'°'}>
      <line x1={a.x} y1={a.y} x2={end.x} y2={end.y} stroke={subtle} strokeWidth="2.5" strokeDasharray="6 3"/>
    </g>
  }
  const b=v.map(v.r.point(p.to))
  const d=length(sub(b,a)),spring=p.kind==='spring',theta=angleOf(sub(b,a))
  const margin=Math.min(d*.27,16),h=Math.min(6.6,d*.075)
  const pitch=Math.max(.2,(d-2*margin)/9)
  const start=`M0 0 H${margin}`
  const wire=Array.from({length:9},(_,i)=>{
    const x=margin+i*pitch
    return ` C${x+pitch*.45} ${-h*1.45} ${x+pitch*1.15} ${-h*1.35} ${x+pitch*.6} 0 S${x+pitch*.45} ${h*1.4} ${x+pitch} 0`
  }).join(' ')
  const end=' H'+d,bad=v.stage===3&&p.id===v.r.solution.failed?.id
  return <g data-chalk-id={p.id} transform={translate(a)+' rotate('+theta+')'} role="img"
    aria-label={forceName(p,zh)+' '+p.id+' '+p.from+'–'+p.to}>
    {spring&&d>19?<g fill="none" strokeLinejoin="round">
      <path d={start+wire+end} stroke={paper} strokeWidth="4.8"/>
      <path d={start+wire+end} stroke={ink} strokeWidth="2.3"/>
      <path d={start+wire+end} stroke={blue} strokeWidth="1"/>
    </g>:<g>
      <path d={`M0 0H${d}`} stroke={bad?hot:ink} strokeWidth="3.8" strokeDasharray={bad?'4 5':undefined}/>
      <path d={`M0 -.5H${d}`} stroke={mix(hot,paper,36)} strokeWidth="1.6" strokeDasharray="4 1.4"/>
    </g>}
    <g transform={`translate(${d} 0) rotate(-90)`}>
      <path d="M-6 8V2Q0-8 6 2V8" fill={paper} stroke={ink} strokeWidth="1.5"/>
      <Ground uid={uid} y={8} rx={14}/>
    </g>
    <line x1="0" y1="0" x2={d} y2="0" stroke="transparent" strokeWidth="17"/>
  </g>
}
function Distribution({v,zh,id}:{v:Layout;zh:boolean;id:string}){
  const a=v.r.loads.find(x=>x.id===id)!
  const start=v.map(a.start!),end=v.map(a.b!),e=screen(axis(Number(a.p.angle??-90)))
  const peak=Math.max(a.w0!,a.w1!),k=(v.narrow?37:51)/(peak||1)
  const x=add(start,mul(e,-k*a.w0!)),y=add(end,mul(e,-k*a.w1!))
  const count=Math.max(2,Math.min(15,Math.floor(length(sub(start,end))/(v.narrow?23:28))))
  return <g data-chalk-id={id} opacity={v.stage===0?1:.52} role="img"
    aria-label={forceName(a.p,zh)+' '+n1(a.w0!)+'–'+n1(a.w1!)+' '+v.r.u+'/'+v.r.l}>
    <path d={`M${xy(start)} L${xy(x)} L${xy(y)} L${xy(end)}Z`} fill={mix(hot,paper,9)}/>
    <line x1={x.x} y1={x.y} x2={y.x} y2={y.y} stroke={hot} strokeWidth="1.35"/>
    {Array.from({length:count+1},(_,i)=>{
      const tip=atAlong(start,end,i/count),tail=atAlong(x,y,i/count)
      if(length(sub(tip,tail))<10)return null
      return <Shaft key={i} a={tail} b={sub(tip,mul(e,8))} color={hot} width={1.3}/>
    })}
  </g>
}
const n1=(x:number)=>String(Number(x.toPrecision(4)))
export function Hardware({v,uid,zh}:{v:Layout;uid:string;zh:boolean}){
  return <>
    {v.r.parts.filter(isSupport).map(p=><Support key={p.id} {...{v,p,uid,zh}}/>)}
    {v.r.parts.filter(isLink).map(p=><Link key={p.id} {...{v,p,uid,zh}}/>)}
    {v.r.beams.map(b=><Member key={b.id} {...{b,v,uid,zh}}/>)}
    {v.r.loads.filter(a=>a.start).map(a=><Distribution key={a.id} {...{id:a.id,v,zh}}/>)}
    {v.r.nodes.map(p=>{
      const x=v.map(p),active=p.id===v.r.origin.id
      return <g key={p.id} data-chalk-id={p.id} role="img" aria-label={p.id+' ('+n1(p.x)+', '+n1(p.y)+') '+v.r.l}
        transform={translate(x)}>
        {active&&<circle r="10.4" stroke={blue} fill={paper} strokeWidth="1.2" strokeDasharray="2 2"/>}
        <circle r={active?6.2:4.1} stroke={active?blue:ink} strokeWidth="1.6" fill={active?mix(blue,paper,30):paper}/>
        <circle r={active?2.7:1.7} fill={active?blue:ink}/>
      </g>
    })}
  </>
}
