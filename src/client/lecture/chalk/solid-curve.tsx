/** 旋转体上描出转它的那条曲线、转轴，切开时再描出这一刀的半径。
 * 学生先在平面图上见过这条线，到了立体上还认得它。 */
import {add,basis,dot,scale,type Point,type World} from '../../../model/lecture/chalk/solid-space.js'
import {project,type Viewport} from '../labs/drafting-camera.js'

const dots=72
export function CurveLines({w,f}:{w:World;f:Viewport}){
  const b=w.bodies[0]!,s=b.revolved!,p=w.plane,along=basis[b.a]!,side:Point=b.a===0?[0,1,0]:[1,0,0]
  const mid=(s.from+s.to)/2,put=(x:number,y:number)=>project(f,add(b.center,add(scale(along,x-mid),scale(side,y))))
  const cut=p&&p.axis===b.a?Math.max(s.from,Math.min(s.to,mid+p.distance*Math.sign(p.eye[b.a])-b.center[b.a])):undefined
  const line=(g:(x:number)=>number,from:number,to:number)=>'M'+Array.from({length:dots+1},(_,i)=>{
    const x=from+(to-from)*i/dots
    return put(x,g(x)).map(n=>n.toFixed(1)).join(',')
  }).join('L')
  const pad=(s.to-s.from)*.12,ink='var(--chalk-ink)',hot='var(--chalk-hot)',paper='var(--chalk-paper)'
  const shown=dot(side,f.eye)>-.05,end=cut??s.to
  const legs=cut===undefined||!p||dot(p.eye,f.eye)<.08?[]:s.curves.map(g=>g(cut)).filter((y,i,all)=>Math.abs(y)>1e-9&&all.indexOf(y)===i)
    .sort((m,n)=>Math.abs(n)-Math.abs(m))
  const o=cut===undefined?undefined:put(cut,0)
  return <svg className="sc-links" viewBox={`0 0 ${f.w} ${f.h}`} aria-hidden>
    <path d={`M${put(s.from-pad,0)}L${put(s.to+pad,0)}`} fill="none" stroke={ink} strokeOpacity={.6} strokeWidth={1.2} strokeDasharray="9 3 2 3"/>
    {s.curves.map((g,i)=><g key={i} fill="none" stroke={hot} strokeWidth={2.4} strokeLinecap="round">
      {end>s.from&&<path d={line(g,s.from,end)} strokeDasharray={shown?undefined:'3 5'} strokeOpacity={shown?1:.5}/>}
      {end<s.to&&<path d={line(g,end,s.to)} strokeDasharray="3 5" strokeWidth={1.7} strokeOpacity={.75}/>}
    </g>)}
    {o&&legs.map((y,i)=>{
      const [x,v]=put(cut!,y),long=Math.hypot(x-o[0],v-o[1])
      if(long<16)return null
      const away=legs.length>1&&i===1?-13:13,at=legs.length>1&&i===0?.78:.5,nx=-(v-o[1])/long,ny=(x-o[0])/long
      return <g key={i}>
        <line x1={o[0]} y1={o[1]} x2={x} y2={v} stroke={ink} strokeWidth={i?3:1.9}/>
        <circle cx={x} cy={v} r={3.6} fill={hot} stroke={paper}/>
        <text x={o[0]+(x-o[0])*at+nx*away} y={o[1]+(v-o[1])*at+ny*away+5} fill={ink} stroke={paper} strokeWidth={4.5} paintOrder="stroke"
          textAnchor="middle" fontSize={16} fontStyle="italic">{legs.length>1&&i===0?'R':'r'}</text>
      </g>
    })}
    {o&&<circle cx={o[0]} cy={o[1]} r={2.8} fill={ink} stroke={paper}/>}
  </svg>
}
